package assignments

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/authz"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/email"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// Where a student's work is for the teacher (WorkStatusSchema).
const (
	workNotHandedIn = "not_handed_in"
	workHandedIn    = "handed_in"
	workGraded      = "graded"
	workReturned    = "returned"
)

const (
	studentNotFound = "Student not found"

	msgCantGradeYet   = "This student hasn't handed in yet. You can grade missing work once the time to hand it in is over."
	msgGradeFirst     = "Grade this work before returning it"
	msgReturned       = "Returned"
	msgAlreadyReturn  = "Already returned"
	msgNothingToGrade = "Nothing to return"
)

// workStudent matches WorkStudentSchema.
type workStudent struct {
	ID         string  `json:"id"`
	Name       string  `json:"name"`
	RollNumber *string `json:"roll_number"`
	Enrolled   bool    `json:"enrolled"`
}

// studentWorkSummary matches StudentWorkSummarySchema.
type studentWorkSummary struct {
	Student     workStudent `json:"student"`
	Status      string      `json:"status"`
	SubmittedAt *time.Time  `json:"submitted_at"`
	Late        bool        `json:"late"`
	FileCount   int32       `json:"file_count"`
	Score       *float64    `json:"score"`
	FinalScore  *float64    `json:"final_score"`
	ReturnedAt  *time.Time  `json:"returned_at"`
}

// studentWork matches StudentWorkSchema: the summary's fields and more.
type studentWork struct {
	studentWorkSummary
	Body         string           `json:"body"`
	Files        []assignmentFile `json:"files"`
	Feedback     string           `json:"feedback"`
	GradedAt     *time.Time       `json:"graded_at"`
	GradedByName *string          `json:"graded_by_name"`
	CanGrade     bool             `json:"can_grade"`
}

// terms are the parts of an assignment that decide how its work is shown.
type terms struct {
	points             pgtype.Int4
	dueAt              pgtype.Timestamptz
	latePolicy         string
	latePenaltyPercent pgtype.Int4
	// window is when work can be handed in (windowOpen, "late" or windowClosed).
	window string
}

// workWindow is the window at now, the same rule as the queries' work_window.
// Reads use it; the writes use the window the database computed under the
// assignment's lock.
func workWindow(dueAt, lateUntil pgtype.Timestamptz, latePolicy string, now time.Time) string {
	switch {
	case !now.After(dueAt.Time):
		return windowOpen
	case latePolicy != latePolicyNone && (!lateUntil.Valid || !now.After(lateUntil.Time)):
		return "late"
	}
	return windowClosed
}

// teacherStatus is where the work is for its teacher. A row graded without
// ever being handed in is missing work that was graded.
func teacherStatus(submittedAt, gradedAt, returnedAt pgtype.Timestamptz) string {
	switch {
	case returnedAt.Valid:
		return workReturned
	case gradedAt.Valid:
		return workGraded
	case submittedAt.Valid:
		return workHandedIn
	}
	return workNotHandedIn
}

// finalScore is the score after the late penalty: the score itself unless the
// work is late under the penalty policy, then reduced by the percentage and
// rounded to two decimals. Nil without a score.
func finalScore(score pgtype.Numeric, late bool, latePolicy string, penalty pgtype.Int4) *float64 {
	s := utils.NumericPtr(score)
	if s == nil || !late || latePolicy != latePolicyPenalty || !penalty.Valid {
		return s
	}
	// In whole hundredths, rounding half up like the database's ROUND: in
	// float64, 2.3 × 0.95 = 2.185 can come out as 2.1849… and round down.
	cents := int64(math.Round(*s * 100))
	f := float64((cents*int64(100-penalty.Int32)+50)/100) / 100
	return &f
}

func (t terms) final(score pgtype.Numeric, late bool) *float64 {
	return finalScore(score, late, t.latePolicy, t.latePenaltyPercent)
}

// canGrade is whether work can be graded: it is handed in, or the time to hand
// it in is over.
func (t terms) canGrade(submittedAt pgtype.Timestamptz) bool {
	return submittedAt.Valid || t.window == windowClosed
}

func newSummary(t terms, student workStudent, submittedAt, gradedAt, returnedAt pgtype.Timestamptz, score pgtype.Numeric, fileCount int32) studentWorkSummary {
	late := isLate(submittedAt, t.dueAt)
	if !submittedAt.Valid {
		// A draft is still the student's own.
		fileCount = 0
	}
	return studentWorkSummary{
		Student:     student,
		Status:      teacherStatus(submittedAt, gradedAt, returnedAt),
		SubmittedAt: instant(submittedAt),
		Late:        late,
		FileCount:   fileCount,
		Score:       utils.NumericPtr(score),
		FinalScore:  t.final(score, late),
		ReturnedAt:  instant(returnedAt),
	}
}

// msgDraftWork refuses work on a draft: its students can't see it, so there is
// nothing to grade, and a grade would leave rows that stop it being deleted.
const msgDraftWork = "Students can't see this assignment yet. Publish it before grading."

// readTerms reads the assignment's terms for a caller who teaches its course.
func (s *Store) readTerms(ctx context.Context, id, userID pgtype.UUID) (terms, db.GetAssignmentRow, error) {
	row, err := s.GetAssignment(ctx, id)
	if err != nil {
		return terms{}, row, err
	}
	if err := requireCourse(ctx, s.Queries, row.CourseID, userID, assignmentNotFound); err != nil {
		return terms{}, row, err
	}
	if !row.PublishedAt.Valid {
		return terms{}, row, locked(msgDraftWork)
	}
	return terms{
		points: row.Points, dueAt: row.DueAt, latePolicy: row.LatePolicy, latePenaltyPercent: row.LatePenaltyPercent,
		window: workWindow(row.DueAt, row.LateUntil, row.LatePolicy, time.Now()),
	}, row, nil
}

// readStudentWork is one student's work as the teacher sees it. A student who
// isn't one of the assignment's is a 404 "Student not found".
func (s *Store) readStudentWork(ctx context.Context, id, studentID, userID pgtype.UUID) (studentWork, error) {
	t, _, err := s.readTerms(ctx, id, userID)
	if err != nil {
		return studentWork{}, err
	}
	row, err := s.GetStudentWork(ctx, db.GetStudentWorkParams{AssignmentID: id, StudentID: studentID})
	if errors.Is(err, pgx.ErrNoRows) {
		return studentWork{}, newRuleError(http.StatusNotFound, constants.NotFound, studentNotFound)
	}
	if err != nil {
		return studentWork{}, err
	}
	student := workStudent{ID: utils.UUIDText(row.StudentID), Name: row.StudentName, RollNumber: utils.TextPtr(row.RollNumber), Enrolled: row.Enrolled}
	out := studentWork{
		Files:        []assignmentFile{},
		GradedAt:     instant(row.GradedAt),
		GradedByName: utils.TextPtr(row.GradedByName),
		CanGrade:     t.canGrade(row.SubmittedAt),
		Feedback:     row.Feedback.String,
	}
	// Only handed-in work is shown: a draft stays private to the student.
	if row.SubmittedAt.Valid {
		out.Body = row.Body.String
		files, err := s.ListSubmissionFiles(ctx, row.SubmissionID)
		if err != nil {
			return studentWork{}, err
		}
		for _, f := range files {
			out.Files = append(out.Files, assignmentFile{
				ID: utils.UUIDText(f.ID), FileName: f.FileName, ContentType: f.ContentType,
				SizeBytes: f.SizeBytes, UploadedAt: f.UploadedAt.Time.UTC(),
			})
		}
	}
	out.studentWorkSummary = newSummary(t, student, row.SubmittedAt, row.GradedAt, row.ReturnedAt, row.Score, int32(len(out.Files)))
	return out, nil
}

// respondWork answers with the student's work as the teacher sees it now.
func (h *Handler) respondWork(c *gin.Context, id, studentID, userID pgtype.UUID, status int, message string) {
	out, err := h.Store.readStudentWork(c.Request.Context(), id, studentID, userID)
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	response.OK(c, status, message, out)
}

// workPathIDs is the caller, the assignment's ID and the student's.
func workPathIDs(c *gin.Context) (actor authz.Actor, id, studentID pgtype.UUID, ok bool) {
	if actor, ok = authz.FromContext(c); !ok {
		return
	}
	if id, ok = pathID(c); !ok {
		return
	}
	studentID, ok = validator.ParamUUID(c, "studentId")
	return
}

// ListWork returns every student of the assignment with where their work is:
// the section's active students (also those who haven't started), and students
// who have left but have work. Ordered by roll number, then name.
func (h *Handler) ListWork(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	t, _, err := h.Store.readTerms(ctx, id, actor.ID)
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rows, err := h.Store.ListAssignmentWork(ctx, id)
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	items := make([]studentWorkSummary, 0, len(rows))
	for _, r := range rows {
		student := workStudent{ID: utils.UUIDText(r.StudentID), Name: r.StudentName, RollNumber: utils.TextPtr(r.RollNumber), Enrolled: r.Enrolled}
		items = append(items, newSummary(t, student, r.SubmittedAt, r.GradedAt, r.ReturnedAt, r.Score, r.FileCount))
	}
	response.OK(c, http.StatusOK, "Work", items)
}

// GetWork returns one student's work, to grade.
func (h *Handler) GetWork(c *gin.Context) {
	actor, id, studentID, ok := workPathIDs(c)
	if !ok {
		return
	}
	h.respondWork(c, id, studentID, actor.ID, http.StatusOK, "Work")
}

// GetWorkFileLink returns a link to one of a student's files that works for a
// few minutes, only when the work is handed in.
func (h *Handler) GetWorkFileLink(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, studentID, fileID, ok := workFilePathIDs(c)
	if !ok || !uploads.Available(c, h.Files) {
		return
	}
	ctx := c.Request.Context()
	if _, _, err := h.Store.readTerms(ctx, id, actor.ID); err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	sub, err := h.Store.GetSubmission(ctx, db.GetSubmissionParams{AssignmentID: id, StudentID: studentID})
	if err != nil || !sub.SubmittedAt.Valid {
		// Not started, or a draft: nothing is shared with the teacher yet.
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			writeError(c, err, fileNotFound)
			return
		}
		writeNotFound(c, fileNotFound)
		return
	}
	row, err := h.Store.GetSubmissionFile(ctx, db.GetSubmissionFileParams{ID: fileID, SubmissionID: sub.ID})
	if err != nil {
		writeError(c, err, fileNotFound)
		return
	}
	uploads.WriteLink(c, h.Files, row.StorageKey)
}

func workFilePathIDs(c *gin.Context) (id, studentID, fileID pgtype.UUID, ok bool) {
	if id, ok = pathID(c); !ok {
		return
	}
	if studentID, ok = validator.ParamUUID(c, "studentId"); !ok {
		return
	}
	fileID, ok = validator.ParamUUID(c, "fileId")
	return
}

// gradeBody matches GradeBodySchema. Strings are trimmed on binding.
type gradeBody struct {
	Score    *float64 `json:"score" label:"Score" binding:"omitempty,gte=0,lte=1000" msg_gte:"The score can't be negative" msg_lte:"The score can be at most 1000"`
	Feedback *string  `json:"feedback" label:"Feedback" binding:"omitempty,max=5000"`
}

// check applies the rule the tags can't: at most two decimal places.
func (b *gradeBody) check() []response.FieldError {
	if b.Score != nil && math.Abs(*b.Score*100-math.Round(*b.Score*100)) >= 1e-6 {
		return []response.FieldError{{Code: constants.ValidationFailed, Field: "score", Message: "Use at most two decimal places"}}
	}
	return nil
}

// sameScore is whether two scores are equal, two NULLs included.
func sameScore(a, b pgtype.Numeric) bool {
	x, y := utils.NumericPtr(a), utils.NumericPtr(b)
	if x == nil || y == nil {
		return x == nil && y == nil
	}
	return math.Abs(*x-*y) < 0.005
}

// GradeWork saves a grade for one student's work. It stays private until
// returned. Work already returned stays returned with the new grade, which the
// student then sees, and is told about when the score changed. Missing work
// can be graded once the time to hand it in is over.
func (h *Handler) GradeWork(c *gin.Context) {
	actor, id, studentID, ok := workPathIDs(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[gradeBody](c)
	if !ok {
		return
	}
	if errs := req.check(); len(errs) > 0 {
		c.JSON(http.StatusBadRequest, response.Body{
			Success: false, Message: "Invalid request body", Code: constants.ValidationFailed, Errors: errs,
		})
		return
	}
	feedback := ""
	if req.Feedback != nil {
		feedback = *req.Feedback
	}

	ctx := c.Request.Context()
	updated := false
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		a, err := lockAssignment(ctx, q, id, actor.ID)
		if err != nil {
			return err
		}
		if !a.PublishedAt.Valid {
			return locked(msgDraftWork)
		}
		cur, err := q.GetStudentWork(ctx, db.GetStudentWorkParams{AssignmentID: id, StudentID: studentID})
		if errors.Is(err, pgx.ErrNoRows) {
			return newRuleError(http.StatusNotFound, constants.NotFound, studentNotFound)
		}
		if err != nil {
			return err
		}
		if !(terms{window: a.WorkWindow}).canGrade(cur.SubmittedAt) {
			return locked(msgCantGradeYet)
		}
		switch {
		case a.Points.Valid && req.Score == nil:
			return fieldError("score", "Enter a score")
		case a.Points.Valid && *req.Score > float64(a.Points.Int32):
			return fieldError("score", "The score can be at most "+strconv.Itoa(int(a.Points.Int32)))
		case !a.Points.Valid && req.Score != nil:
			return fieldError("score", "This assignment isn't scored")
		}
		if err := q.EnsureSubmission(ctx, db.EnsureSubmissionParams{AssignmentID: id, StudentID: studentID}); err != nil {
			return err
		}
		sub, err := q.LockSubmission(ctx, db.LockSubmissionParams{AssignmentID: id, StudentID: studentID})
		if err != nil {
			return err
		}
		score := utils.PtrToNullableNumeric(req.Score)
		if err := q.GradeSubmission(ctx, db.GradeSubmissionParams{ID: sub.ID, Score: score, Feedback: feedback, GradedBy: actor.ID}); err != nil {
			return err
		}
		updated = sub.ReturnedAt.Valid && !sameScore(cur.ReturnedScore, score)
		return nil
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "work graded", "assignment_id", utils.UUIDText(id), "student_id", utils.UUIDText(studentID))
	if updated {
		h.emailGrades(c, id, []pgtype.UUID{studentID}, true)
	}
	h.respondWork(c, id, studentID, actor.ID, http.StatusOK, "Grade saved")
}

// ReturnOne returns one student's graded work, so they see the grade and are
// told. Work already returned is left as it is.
func (h *Handler) ReturnOne(c *gin.Context) {
	actor, id, studentID, ok := workPathIDs(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	already := false
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		a, err := lockAssignment(ctx, q, id, actor.ID)
		if err != nil {
			return err
		}
		if !a.PublishedAt.Valid {
			return locked(msgDraftWork)
		}
		cur, err := q.GetStudentWork(ctx, db.GetStudentWorkParams{AssignmentID: id, StudentID: studentID})
		if errors.Is(err, pgx.ErrNoRows) {
			return newRuleError(http.StatusNotFound, constants.NotFound, studentNotFound)
		}
		if err != nil {
			return err
		}
		if !cur.GradedAt.Valid {
			return locked(msgGradeFirst)
		}
		if cur.ReturnedAt.Valid {
			already = true
			return nil
		}
		_, err = q.ReturnGradedWork(ctx, db.ReturnGradedWorkParams{AssignmentID: id, StudentIds: []pgtype.UUID{studentID}})
		return err
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	message := msgReturned
	if already {
		message = msgAlreadyReturn
	} else {
		rlog.Info(c, "work returned", "assignment_id", utils.UUIDText(id), "student_id", utils.UUIDText(studentID))
		h.emailGrades(c, id, []pgtype.UUID{studentID}, false)
	}
	h.respondWork(c, id, studentID, actor.ID, http.StatusOK, message)
}

// returnBody matches ReturnWorkBodySchema.
type returnBody struct {
	StudentIDs []string `json:"student_ids" label:"Students" binding:"omitempty,min=1,max=500,dive,uuid"`
}

// returnedWork matches ReturnedWorkSchema.
type returnedWork struct {
	Returned int `json:"returned"`
}

// ReturnWork returns the graded work of the given students, or of all students
// when none are given. Work not graded, or already returned, is left alone.
func (h *Handler) ReturnWork(c *gin.Context) {
	actor, id, ok := studentPathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[returnBody](c)
	if !ok {
		return
	}
	var only []pgtype.UUID // nil: everyone
	for _, s := range req.StudentIDs {
		only = append(only, utils.ToNullableUUID(s))
	}

	ctx := c.Request.Context()
	var returned []pgtype.UUID
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		a, err := lockAssignment(ctx, q, id, actor.ID)
		if err != nil {
			return err
		}
		if !a.PublishedAt.Valid {
			return locked(msgDraftWork)
		}
		rows, err := q.ReturnGradedWork(ctx, db.ReturnGradedWorkParams{AssignmentID: id, StudentIds: only})
		for _, r := range rows {
			returned = append(returned, r.StudentID)
		}
		return err
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	if len(returned) == 0 {
		response.OK(c, http.StatusOK, msgNothingToGrade, returnedWork{})
		return
	}
	rlog.Info(c, "work returned", "assignment_id", utils.UUIDText(id), "count", len(returned))
	h.emailGrades(c, id, returned, false)
	response.OK(c, http.StatusOK, fmt.Sprintf("Returned %d", len(returned)), returnedWork{Returned: len(returned)})
}

// emailGrades tells students their work was returned, or (updated) that the
// grade of returned work changed, after the response. A failure is only
// logged: the grade stands either way. Feedback text is never sent.
func (h *Handler) emailGrades(c *gin.Context, assignmentID pgtype.UUID, students []pgtype.UUID, updated bool) {
	requestID := c.GetString(constants.RequestIDKey)
	link := strings.TrimRight(h.Config.FrontendURL, "/") + "/student/assignments/" + utils.UUIDText(assignmentID)
	h.Jobs.Go("grade returned email", func(ctx context.Context) {
		fail := func(msg string, err error) {
			slog.Error(msg, "request_id", requestID, "assignment_id", utils.UUIDText(assignmentID), "error", err)
		}
		a, err := h.Store.GetAssignment(ctx, assignmentID)
		if err != nil {
			fail("failed to load assignment for grade emails", err)
			return
		}
		course, err := h.Store.GetCourseOverview(ctx, a.CourseID)
		if err != nil {
			fail("failed to load course for grade emails", err)
			return
		}
		work, err := h.Store.ListAssignmentWork(ctx, assignmentID)
		if err != nil {
			fail("failed to load work for grade emails", err)
			return
		}
		byStudent := make(map[pgtype.UUID]db.ListAssignmentWorkRow, len(work))
		for _, w := range work {
			byStudent[w.StudentID] = w
		}
		// Students who left the class can't open the assignment any more, so
		// the link would be a dead end: they aren't emailed.
		var ids []pgtype.UUID
		for _, id := range students {
			if w, ok := byStudent[id]; ok && w.Enrolled {
				ids = append(ids, id)
			}
		}
		if len(ids) == 0 {
			return
		}
		users, err := h.Store.ListGradeRecipients(ctx, ids)
		if err != nil {
			fail("failed to load students for grade emails", err)
			return
		}
		for _, user := range users {
			w := byStudent[user.ID]
			line := scoreLine(a.Points, w.ReturnedScore, isLate(w.SubmittedAt, a.DueAt), a.LatePolicy, a.LatePenaltyPercent)
			msg, err := email.GradeReturnedEmail(user.Email, user.Name, a.Title, course.SubjectName, line, link, updated)
			if err == nil {
				err = h.Mailer.Send(ctx, msg)
			}
			if err != nil {
				fail("failed to send grade email", err)
			}
		}
	})
}

// number is a score as text: "16.2", "18".
func number(f float64) string { return strconv.FormatFloat(f, 'f', -1, 64) }

// scoreLine is the sentence about the score in a grade email. An unscored
// assignment has no score to tell; the feedback is read on the assignment page.
func scoreLine(points pgtype.Int4, score pgtype.Numeric, late bool, latePolicy string, penalty pgtype.Int4) string {
	s := utils.NumericPtr(score)
	if !points.Valid || s == nil {
		return "Your teacher left feedback."
	}
	final := finalScore(score, late, latePolicy, penalty)
	out := fmt.Sprintf("Score: %s out of %d", number(*final), points.Int32)
	if *final != *s {
		out += fmt.Sprintf(" (%s before the late penalty)", number(*s))
	}
	return out + "."
}
