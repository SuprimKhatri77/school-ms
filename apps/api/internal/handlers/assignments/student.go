package assignments

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/authz"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// Where a student's work is (SubmissionStatusSchema) and when it can be handed
// in (WorkWindowSchema).
const (
	statusNone      = "none"
	statusDraft     = "draft"
	statusSubmitted = "submitted"
	statusReturned  = "returned"

	windowOpen   = "open"
	windowClosed = "closed"
)

// The reasons a change to a student's work is refused (409 SUBMISSION_LOCKED).
const (
	// Neutral on purpose: a grade isn't shown, or hinted at, before it's
	// returned.
	msgMarking      = "This work is locked and can't be changed now"
	msgHandedIn     = "You've handed this in. Take it back to change it."
	msgClosed       = "The due time has passed and late work isn't taken any more"
	msgNoUnsubmit   = "The due time has passed, so handed-in work can't be taken back"
	msgNotHandedIn  = "This work isn't handed in"
	msgAlreadyIn    = "This work is already handed in"
	msgNothingToAdd = "Write an answer or add a file before handing in"
)

// maxSubmissionFiles is how many files a student can add to their work.
const maxSubmissionFiles = 5

func locked(message string) *ruleError {
	return newRuleError(http.StatusConflict, constants.SubmissionLocked, message)
}

// studentCourse matches StudentAssignmentCourseSchema.
type studentCourse struct {
	ID      string `json:"id"`
	Subject struct {
		Code string `json:"code"`
		Name string `json:"name"`
	} `json:"subject"`
}

// studentSummary matches StudentAssignmentSummarySchema.
type studentSummary struct {
	ID                 string        `json:"id"`
	Title              string        `json:"title"`
	Course             studentCourse `json:"course"`
	DueAt              time.Time     `json:"due_at"`
	Points             *int32        `json:"points"`
	LatePolicy         string        `json:"late_policy"`
	LatePenaltyPercent *int32        `json:"late_penalty_percent"`
	LateUntil          *time.Time    `json:"late_until"`
	Window             string        `json:"window"`
	Status             string        `json:"status"`
	SubmittedAt        *time.Time    `json:"submitted_at"`
	Late               bool          `json:"late"`
	// FinalScore is the score after any late penalty, once returned.
	FinalScore *float64 `json:"final_score"`
}

// returnedGrade matches ReturnedGradeSchema.
type returnedGrade struct {
	Score      *float64  `json:"score"`
	FinalScore *float64  `json:"final_score"`
	Feedback   string    `json:"feedback"`
	ReturnedAt time.Time `json:"returned_at"`
}

// studentSubmission matches StudentSubmissionSchema. Grade is set only once
// the work is returned: until then graded_at, the score and the feedback are
// never part of it.
type studentSubmission struct {
	Status      string           `json:"status"`
	Body        string           `json:"body"`
	Files       []assignmentFile `json:"files"`
	SubmittedAt *time.Time       `json:"submitted_at"`
	Late        bool             `json:"late"`
	CanEdit     bool             `json:"can_edit"`
	CanSubmit   bool             `json:"can_submit"`
	CanUnsubmit bool             `json:"can_unsubmit"`
	Grade       *returnedGrade   `json:"grade"`
}

// studentAssignment matches StudentAssignmentSchema.
type studentAssignment struct {
	ID                 string            `json:"id"`
	Title              string            `json:"title"`
	Course             studentCourse     `json:"course"`
	DueAt              time.Time         `json:"due_at"`
	Points             *int32            `json:"points"`
	LatePolicy         string            `json:"late_policy"`
	LatePenaltyPercent *int32            `json:"late_penalty_percent"`
	LateUntil          *time.Time        `json:"late_until"`
	Window             string            `json:"window"`
	Instructions       string            `json:"instructions"`
	Files              []assignmentFile  `json:"files"`
	Submission         studentSubmission `json:"submission"`
}

func newStudentCourse(id pgtype.UUID, code, name string) studentCourse {
	c := studentCourse{ID: utils.UUIDText(id)}
	c.Subject.Code, c.Subject.Name = code, name
	return c
}

// statusOf is where the work is. A graded submission that isn't returned is
// still "submitted" to the student. A row with no text or file isn't a draft
// (hasWork false): grading missing work creates one, and the student must not
// see that before the grade is returned.
func statusOf(hasWork bool, submittedAt, returnedAt pgtype.Timestamptz) string {
	switch {
	case returnedAt.Valid:
		return statusReturned
	case submittedAt.Valid:
		return statusSubmitted
	case hasWork:
		return statusDraft
	default:
		return statusNone
	}
}

// isLate is whether the work was handed in after the due time.
func isLate(submittedAt, dueAt pgtype.Timestamptz) bool {
	return submittedAt.Valid && submittedAt.Time.After(dueAt.Time)
}

// saveBody matches SaveSubmissionBodySchema. Strings are trimmed on binding.
type saveBody struct {
	Body *string `json:"body" label:"Your answer" binding:"required,max=20000"`
}

// studentPathID is the caller's ID and the assignment's.
func studentPathID(c *gin.Context) (actor authz.Actor, id pgtype.UUID, ok bool) {
	if actor, ok = authz.FromContext(c); !ok {
		return
	}
	id, ok = pathID(c)
	return
}

// readStudentAssignment is the assignment as the student sees it, with their
// work. A missing, unpublished or other section's assignment is pgx.ErrNoRows.
func (s *Store) readStudentAssignment(ctx context.Context, id, studentID pgtype.UUID) (studentAssignment, error) {
	row, err := s.GetStudentAssignment(ctx, db.GetStudentAssignmentParams{ID: id, StudentID: studentID})
	if err != nil {
		return studentAssignment{}, err
	}
	files, err := s.ListAssignmentFiles(ctx, id)
	if err != nil {
		return studentAssignment{}, err
	}
	out := studentAssignment{
		ID:                 utils.UUIDText(row.ID),
		Title:              row.Title,
		Course:             newStudentCourse(row.CourseID, row.SubjectCode, row.SubjectName),
		DueAt:              row.DueAt.Time.UTC(),
		Points:             int4Ptr(row.Points),
		LatePolicy:         row.LatePolicy,
		LatePenaltyPercent: int4Ptr(row.LatePenaltyPercent),
		LateUntil:          instant(row.LateUntil),
		Window:             row.WorkWindow,
		Instructions:       row.Instructions,
		Files:              make([]assignmentFile, 0, len(files)),
	}
	for _, f := range files {
		out.Files = append(out.Files, assignmentFile{
			ID: utils.UUIDText(f.ID), FileName: f.FileName, ContentType: f.ContentType,
			SizeBytes: f.SizeBytes, UploadedAt: f.UploadedAt.Time.UTC(),
		})
	}

	sub, err := s.GetSubmission(ctx, db.GetSubmissionParams{AssignmentID: id, StudentID: studentID})
	exists := err == nil
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return studentAssignment{}, err
	}
	out.Submission = studentSubmission{Status: statusNone, Files: []assignmentFile{}}
	var subFiles []db.ListSubmissionFilesRow
	if exists {
		if subFiles, err = s.ListSubmissionFiles(ctx, sub.ID); err != nil {
			return studentAssignment{}, err
		}
	}
	for _, f := range subFiles {
		out.Submission.Files = append(out.Submission.Files, assignmentFile{
			ID: utils.UUIDText(f.ID), FileName: f.FileName, ContentType: f.ContentType,
			SizeBytes: f.SizeBytes, UploadedAt: f.UploadedAt.Time.UTC(),
		})
	}
	hasWork := exists && (strings.TrimSpace(sub.Body) != "" || len(subFiles) > 0)
	out.Submission.Status = statusOf(hasWork, sub.SubmittedAt, sub.ReturnedAt)
	out.Submission.Body = sub.Body
	out.Submission.SubmittedAt = instant(sub.SubmittedAt)
	out.Submission.Late = isLate(sub.SubmittedAt, row.DueAt)
	out.Submission.CanEdit = row.WorkWindow != windowClosed && !sub.SubmittedAt.Valid && !sub.GradedAt.Valid
	out.Submission.CanSubmit = out.Submission.CanEdit && (strings.TrimSpace(sub.Body) != "" || len(subFiles) > 0)
	out.Submission.CanUnsubmit = sub.SubmittedAt.Valid && !sub.GradedAt.Valid && row.WorkWindow == windowOpen
	if sub.ReturnedAt.Valid {
		out.Submission.Grade = &returnedGrade{
			Score:      utils.NumericPtr(sub.Score),
			FinalScore: finalScore(sub.Score, out.Submission.Late, row.LatePolicy, row.LatePenaltyPercent),
			Feedback:   sub.Feedback,
			ReturnedAt: sub.ReturnedAt.Time.UTC(),
		}
	}
	return out, nil
}

// respondStudent answers with the assignment as the student sees it now.
func (h *Handler) respondStudent(c *gin.Context, id, studentID pgtype.UUID, status int, message string) {
	out, err := h.Store.readStudentAssignment(c.Request.Context(), id, studentID)
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	response.OK(c, status, message, out)
}

// ListMyAssignments returns the published assignments of the student's
// courses, soonest due first, with where their work on each is.
func (h *Handler) ListMyAssignments(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	rows, err := h.Store.ListStudentAssignments(c.Request.Context(), actor.ID)
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	items := make([]studentSummary, 0, len(rows))
	for _, r := range rows {
		var final *float64
		if r.ReturnedAt.Valid {
			final = finalScore(r.Score, isLate(r.SubmittedAt, r.DueAt), r.LatePolicy, r.LatePenaltyPercent)
		}
		items = append(items, studentSummary{
			ID: utils.UUIDText(r.ID), Title: r.Title,
			Course: newStudentCourse(r.CourseID, r.SubjectCode, r.SubjectName),
			DueAt:  r.DueAt.Time.UTC(), Points: int4Ptr(r.Points), LatePolicy: r.LatePolicy,
			LatePenaltyPercent: int4Ptr(r.LatePenaltyPercent), LateUntil: instant(r.LateUntil),
			Window: r.WorkWindow, Status: statusOf(r.SubmissionID.Valid && r.HasWork, r.SubmittedAt, r.ReturnedAt),
			SubmittedAt: instant(r.SubmittedAt), Late: isLate(r.SubmittedAt, r.DueAt),
			FinalScore: final,
		})
	}
	response.OK(c, http.StatusOK, "Assignments", items)
}

// GetMyAssignment returns one assignment with the student's work on it.
func (h *Handler) GetMyAssignment(c *gin.Context) {
	actor, id, ok := studentPathID(c)
	if !ok {
		return
	}
	h.respondStudent(c, id, actor.ID, http.StatusOK, "Assignment")
}

// work is the student's locked submission and the assignment's window.
// exists is false when the student has no work yet (lockWork without ensure);
// the other fields are then empty.
type work struct {
	exists      bool
	id          pgtype.UUID
	window      string
	body        string
	submittedAt pgtype.Timestamptz
	gradedAt    pgtype.Timestamptz
}

// lockWork locks the assignment FOR SHARE (404 unless the student can see it),
// then the student's submission FOR UPDATE, creating it first when ensure is
// set. Without ensure and without a submission, exists is false.
func lockWork(ctx context.Context, q *db.Queries, id, studentID pgtype.UUID, ensure bool) (work, error) {
	a, err := q.LockStudentAssignment(ctx, db.LockStudentAssignmentParams{ID: id, StudentID: studentID})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return work{}, newRuleError(http.StatusNotFound, constants.NotFound, assignmentNotFound)
		}
		return work{}, err
	}
	if ensure {
		if err := q.EnsureSubmission(ctx, db.EnsureSubmissionParams{AssignmentID: id, StudentID: studentID}); err != nil {
			return work{}, err
		}
	}
	sub, err := q.LockSubmission(ctx, db.LockSubmissionParams{AssignmentID: id, StudentID: studentID})
	if errors.Is(err, pgx.ErrNoRows) {
		return work{window: a.WorkWindow}, nil
	}
	if err != nil {
		return work{}, err
	}
	return work{exists: true, id: sub.ID, window: a.WorkWindow, body: sub.Body, submittedAt: sub.SubmittedAt, gradedAt: sub.GradedAt}, nil
}

// canChange refuses a change to the text or files unless the work can be
// edited now.
func (w work) canChange() error {
	switch {
	case w.gradedAt.Valid:
		return locked(msgMarking)
	case w.submittedAt.Valid:
		return locked(msgHandedIn)
	case w.window == windowClosed:
		return locked(msgClosed)
	}
	return nil
}

// SaveSubmission saves the text of the student's work, creating it on the
// first save.
func (h *Handler) SaveSubmission(c *gin.Context) {
	actor, id, ok := studentPathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[saveBody](c)
	if !ok {
		return
	}
	body := strings.TrimSpace(*req.Body)
	ctx := c.Request.Context()
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		// An empty answer doesn't start work: a row would count as started and
		// stop the teacher unpublishing or deleting the assignment.
		w, err := lockWork(ctx, q, id, actor.ID, body != "")
		if err != nil {
			return err
		}
		if err := w.canChange(); err != nil {
			return err
		}
		if !w.exists {
			return nil
		}
		return q.SetSubmissionBody(ctx, db.SetSubmissionBodyParams{ID: w.id, Body: body})
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "submission saved", "assignment_id", utils.UUIDText(id))
	h.respondStudent(c, id, actor.ID, http.StatusOK, "Saved")
}

// SubmitWork hands the student's work in. It needs text or a file.
func (h *Handler) SubmitWork(c *gin.Context) {
	actor, id, ok := studentPathID(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		w, err := lockWork(ctx, q, id, actor.ID, false)
		if err != nil {
			return err
		}
		if !w.exists {
			return fieldError("body", msgNothingToAdd)
		}
		if w.submittedAt.Valid && !w.gradedAt.Valid {
			return locked(msgAlreadyIn)
		}
		if err := w.canChange(); err != nil {
			return err
		}
		files, err := q.CountSubmissionFiles(ctx, w.id)
		if err != nil {
			return err
		}
		if strings.TrimSpace(w.body) == "" && files == 0 {
			return fieldError("body", msgNothingToAdd)
		}
		return q.SetSubmitted(ctx, db.SetSubmittedParams{ID: w.id, Submitted: true})
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "work handed in", "assignment_id", utils.UUIDText(id))
	h.respondStudent(c, id, actor.ID, http.StatusOK, "Handed in")
}

// UnsubmitWork takes handed-in work back to change it, before the due time
// and until the teacher starts marking.
func (h *Handler) UnsubmitWork(c *gin.Context) {
	actor, id, ok := studentPathID(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		w, err := lockWork(ctx, q, id, actor.ID, false)
		if err != nil {
			return err
		}
		if !w.exists {
			return locked(msgNotHandedIn)
		}
		switch {
		case w.gradedAt.Valid:
			return locked(msgMarking)
		case !w.submittedAt.Valid:
			return locked(msgNotHandedIn)
		case w.window != windowOpen:
			return locked(msgNoUnsubmit)
		}
		return q.SetSubmitted(ctx, db.SetSubmittedParams{ID: w.id, Submitted: false})
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "work taken back", "assignment_id", utils.UUIDText(id))
	h.respondStudent(c, id, actor.ID, http.StatusOK, "Taken back")
}
