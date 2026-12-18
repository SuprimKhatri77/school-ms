package assignments

import (
	"context"
	"net/http"
	"regexp"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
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

const (
	latePolicyNone    = "none"
	latePolicyPenalty = "penalty"

	courseNotFound     = "Course not found"
	assignmentNotFound = "Assignment not found"
)

// timeOfDay matches TimeOfDaySchema in @repo/types: HH:MM on a 24-hour clock.
var timeOfDay = regexp.MustCompile(`^([01][0-9]|2[0-3]):[0-5][0-9]$`)

// ref matches RefSchema.
type ref struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// subjectRef matches SubjectRefSchema.
type subjectRef struct {
	ID   string `json:"id"`
	Code string `json:"code"`
	Name string `json:"name"`
}

// courseOverview matches CourseOverviewSchema in @repo/types.
type courseOverview struct {
	ID           string     `json:"id"`
	Subject      subjectRef `json:"subject"`
	Section      ref        `json:"section"`
	LevelName    string     `json:"level_name"`
	Program      ref        `json:"program"`
	AcademicYear ref        `json:"academic_year"`
	AcademicTerm *ref       `json:"academic_term"`
	StudentCount int32      `json:"student_count"`
}

// assignmentSummary matches TeacherAssignmentSummarySchema.
type assignmentSummary struct {
	ID             string     `json:"id"`
	Title          string     `json:"title"`
	DueAt          time.Time  `json:"due_at"`
	Points         *int32     `json:"points"`
	LatePolicy     string     `json:"late_policy"`
	PublishedAt    *time.Time `json:"published_at"`
	FileCount      int32      `json:"file_count"`
	SubmittedCount int32      `json:"submitted_count"`
	GradedCount    int32      `json:"graded_count"`
	ReturnedCount  int32      `json:"returned_count"`
}

// assignmentFile matches AssignmentFileSchema: a file without where it is
// stored.
type assignmentFile struct {
	ID          string    `json:"id"`
	FileName    string    `json:"file_name"`
	ContentType string    `json:"content_type"`
	SizeBytes   int32     `json:"size_bytes"`
	UploadedAt  time.Time `json:"uploaded_at"`
}

// teacherAssignment matches TeacherAssignmentSchema.
type teacherAssignment struct {
	ID                 string           `json:"id"`
	CourseID           string           `json:"course_id"`
	Title              string           `json:"title"`
	Instructions       string           `json:"instructions"`
	DueAt              time.Time        `json:"due_at"`
	DueOn              string           `json:"due_on"`
	DueTime            string           `json:"due_time"`
	Points             *int32           `json:"points"`
	LatePolicy         string           `json:"late_policy"`
	LatePenaltyPercent *int32           `json:"late_penalty_percent"`
	LateUntil          *time.Time       `json:"late_until"`
	LateUntilOn        *string          `json:"late_until_on"`
	LateUntilTime      *string          `json:"late_until_time"`
	PublishedAt        *time.Time       `json:"published_at"`
	CreatedByName      *string          `json:"created_by_name"`
	CreatedAt          time.Time        `json:"created_at"`
	UpdatedAt          time.Time        `json:"updated_at"`
	Files              []assignmentFile `json:"files"`
	HasSubmissions     bool             `json:"has_submissions"`
	MaxScore           *float64         `json:"max_score"`
}

// instant is a stored time as UTC, or nil for NULL.
func instant(t pgtype.Timestamptz) *time.Time {
	if !t.Valid {
		return nil
	}
	utc := t.Time.UTC()
	return &utc
}

// wallDate and wallClock split a wall-clock time in the school's time zone
// into the form's date (YYYY-MM-DD) and time of day (HH:MM).
func wallDate(t pgtype.Timestamp) string  { return t.Time.Format("2006-01-02") }
func wallClock(t pgtype.Timestamp) string { return t.Time.Format("15:04") }

// wallDatePtr and wallClockPtr are nil for NULL.
func wallDatePtr(t pgtype.Timestamp) *string {
	if !t.Valid {
		return nil
	}
	s := wallDate(t)
	return &s
}

func wallClockPtr(t pgtype.Timestamp) *string {
	if !t.Valid {
		return nil
	}
	s := wallClock(t)
	return &s
}

func int4Ptr(n pgtype.Int4) *int32 {
	return utils.Int4Ptr(n)
}

// assignmentBody matches AssignmentBodySchema in @repo/types. Times are in the
// school's time zone. check applies the rules its tags can't.
type assignmentBody struct {
	Title              string  `json:"title" label:"Title" binding:"required,max=200"`
	Instructions       *string `json:"instructions" label:"Instructions" binding:"omitempty,max=10000"`
	DueOn              string  `json:"due_on" label:"Due date" binding:"required,date_format"`
	DueTime            string  `json:"due_time" label:"Due time" binding:"required"`
	Points             *int32  `json:"points" label:"Points" binding:"omitempty,min=1,max=1000" msg_min:"Points must be at least 1" msg_max:"Points must be at most 1000"`
	LatePolicy         string  `json:"late_policy" label:"Late work" binding:"required,oneof=none accept penalty"`
	LatePenaltyPercent *int32  `json:"late_penalty_percent" label:"Late penalty" binding:"omitempty,min=1,max=100" msg_min:"Late penalty must be at least 1" msg_max:"Late penalty must be at most 100"`
	LateUntilOn        *string `json:"late_until_on" label:"Late work until" binding:"omitempty,date_format"`
	LateUntilTime      *string `json:"late_until_time" label:"Late work until (time)"`
}

const timeMessage = "Enter a time like 23:59"

// check applies the rules the tags can't, mirroring the superRefine of
// AssignmentBodySchema (same paths and messages), and the time-of-day format.
func (b *assignmentBody) check() []response.FieldError {
	var errs []response.FieldError
	add := func(field, message string) {
		errs = append(errs, response.FieldError{Code: constants.ValidationFailed, Field: field, Message: message})
	}

	dueTimeOK := timeOfDay.MatchString(b.DueTime)
	if !dueTimeOK {
		add("due_time", timeMessage)
	}
	untilTimeOK := b.LateUntilTime == nil || timeOfDay.MatchString(*b.LateUntilTime)
	if !untilTimeOK {
		add("late_until_time", timeMessage)
	}

	if b.LatePolicy == latePolicyPenalty {
		if b.LatePenaltyPercent == nil {
			add("late_penalty_percent", "Enter the penalty for late work")
		}
		if b.Points == nil {
			add("points", "A late penalty needs points to take it from")
		}
	} else if b.LatePenaltyPercent != nil {
		add("late_penalty_percent", "Only the penalty policy takes a late penalty")
	}

	if b.LateUntilOn == nil && b.LateUntilTime == nil {
		return errs
	}
	if b.LatePolicy == latePolicyNone {
		add("late_until_on", "Late work isn't taken, so it has no cutoff")
		return errs
	}
	if b.LateUntilOn == nil || b.LateUntilTime == nil {
		missing := "late_until_on"
		if b.LateUntilOn != nil {
			missing = "late_until_time"
		}
		add(missing, "Enter both the date and the time late work is taken until")
		return errs
	}
	// Same zone, same formats: the strings compare in time order.
	if dueTimeOK && untilTimeOK && *b.LateUntilOn+" "+*b.LateUntilTime <= b.DueOn+" "+b.DueTime {
		add("late_until_on", "Late work must be taken until after the due time")
	}
	return errs
}

// wallTime reads a date and time of day as a wall-clock time, which the
// queries turn into an instant in the school's time zone. The body has passed
// its checks, so it parses.
func wallTime(on, at string) pgtype.Timestamp {
	t, err := time.Parse("2006-01-02 15:04", on+" "+at)
	if err != nil {
		return pgtype.Timestamp{}
	}
	return pgtype.Timestamp{Time: t, Valid: true}
}

// bindBody reads and checks the request body, answering 400 on failure.
func bindBody(c *gin.Context) (*assignmentBody, bool) {
	body, ok := validator.BindJSON[assignmentBody](c)
	if !ok {
		return nil, false
	}
	if errs := body.check(); len(errs) > 0 {
		c.JSON(http.StatusBadRequest, response.Body{
			Success: false,
			Message: "Invalid request body",
			Code:    constants.ValidationFailed,
			Errors:  errs,
		})
		return nil, false
	}
	return body, true
}

func (b *assignmentBody) instructions() string {
	if b.Instructions == nil {
		return ""
	}
	return *b.Instructions
}

func (b *assignmentBody) lateUntilLocal() pgtype.Timestamp {
	if b.LateUntilOn == nil || b.LateUntilTime == nil {
		return pgtype.Timestamp{}
	}
	return wallTime(*b.LateUntilOn, *b.LateUntilTime)
}

func nullableInt4(n *int32) pgtype.Int4 { return utils.PtrToNullableInt4(n) }

// requireCourse answers 404 unless the caller may act as the course's teacher.
func requireCourse(ctx context.Context, q *db.Queries, courseID, userID pgtype.UUID, notFound string) error {
	allowed, err := authz.CanTeachCourse(ctx, q, courseID, userID)
	if err != nil {
		return err
	}
	if !allowed {
		return newRuleError(http.StatusNotFound, constants.NotFound, notFound)
	}
	return nil
}

// lockAssignment locks the assignment for a change and checks the caller
// teaches its course. A missing assignment and one the caller may not use give
// the same 404.
func lockAssignment(ctx context.Context, q *db.Queries, id, userID pgtype.UUID) (db.LockAssignmentRow, error) {
	locked, err := q.LockAssignment(ctx, id)
	if err != nil {
		return db.LockAssignmentRow{}, err
	}
	if err := requireCourse(ctx, q, locked.CourseID, userID, assignmentNotFound); err != nil {
		return db.LockAssignmentRow{}, err
	}
	return locked, nil
}

// readAssignment is the assignment as its teachers see it, for a caller who
// teaches its course.
func (s *Store) readAssignment(ctx context.Context, id, userID pgtype.UUID) (teacherAssignment, error) {
	row, err := s.GetAssignment(ctx, id)
	if err != nil {
		return teacherAssignment{}, err
	}
	if err := requireCourse(ctx, s.Queries, row.CourseID, userID, assignmentNotFound); err != nil {
		return teacherAssignment{}, err
	}
	files, err := s.ListAssignmentFiles(ctx, id)
	if err != nil {
		return teacherAssignment{}, err
	}
	hasSubmissions, err := s.AssignmentHasSubmissions(ctx, id)
	if err != nil {
		return teacherAssignment{}, err
	}
	maxScore, err := s.MaxAssignmentScore(ctx, id)
	if err != nil {
		return teacherAssignment{}, err
	}

	out := teacherAssignment{
		ID:                 utils.UUIDText(row.ID),
		CourseID:           utils.UUIDText(row.CourseID),
		Title:              row.Title,
		Instructions:       row.Instructions,
		DueAt:              row.DueAt.Time.UTC(),
		DueOn:              wallDate(row.DueLocal),
		DueTime:            wallClock(row.DueLocal),
		Points:             int4Ptr(row.Points),
		LatePolicy:         row.LatePolicy,
		LatePenaltyPercent: int4Ptr(row.LatePenaltyPercent),
		LateUntil:          instant(row.LateUntil),
		LateUntilOn:        wallDatePtr(row.LateUntilLocal),
		LateUntilTime:      wallClockPtr(row.LateUntilLocal),
		PublishedAt:        instant(row.PublishedAt),
		CreatedByName:      utils.TextPtr(row.CreatedByName),
		CreatedAt:          row.CreatedAt.Time.UTC(),
		UpdatedAt:          row.UpdatedAt.Time.UTC(),
		Files:              make([]assignmentFile, 0, len(files)),
		HasSubmissions:     hasSubmissions,
		MaxScore:           utils.NumericPtr(maxScore),
	}
	for _, f := range files {
		out.Files = append(out.Files, assignmentFile{
			ID: utils.UUIDText(f.ID), FileName: f.FileName, ContentType: f.ContentType,
			SizeBytes: f.SizeBytes, UploadedAt: f.UploadedAt.Time.UTC(),
		})
	}
	return out, nil
}

// respond answers with the assignment as the caller sees it now.
func (h *Handler) respond(c *gin.Context, id, userID pgtype.UUID, status int, message string) {
	assignment, err := h.Store.readAssignment(c.Request.Context(), id, userID)
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	response.OK(c, status, message, assignment)
}

// GetCourse returns a course's heading details.
func (h *Handler) GetCourse(c *gin.Context) {
	ctx := c.Request.Context()
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	courseID, ok := pathID(c)
	if !ok {
		return
	}
	if err := requireCourse(ctx, h.Store.Queries, courseID, actor.ID, courseNotFound); err != nil {
		writeError(c, err, courseNotFound)
		return
	}
	row, err := h.Store.GetCourseOverview(ctx, courseID)
	if err != nil {
		writeError(c, err, courseNotFound)
		return
	}
	out := courseOverview{
		ID:           utils.UUIDText(row.ID),
		Subject:      subjectRef{ID: utils.UUIDText(row.SubjectID), Code: row.SubjectCode, Name: row.SubjectName},
		Section:      ref{ID: utils.UUIDText(row.SectionID), Name: row.SectionName},
		LevelName:    row.LevelName,
		Program:      ref{ID: utils.UUIDText(row.ProgramID), Name: row.ProgramName},
		AcademicYear: ref{ID: utils.UUIDText(row.AcademicYearID), Name: row.AcademicYearName},
		StudentCount: row.StudentCount,
	}
	if row.AcademicTermID.Valid {
		out.AcademicTerm = &ref{ID: utils.UUIDText(row.AcademicTermID), Name: row.AcademicTermName.String}
	}
	response.OK(c, http.StatusOK, "Course", out)
}

// ListCourseAssignments returns the course's assignments, drafts included,
// latest due first.
func (h *Handler) ListCourseAssignments(c *gin.Context) {
	ctx := c.Request.Context()
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	courseID, ok := pathID(c)
	if !ok {
		return
	}
	if err := requireCourse(ctx, h.Store.Queries, courseID, actor.ID, courseNotFound); err != nil {
		writeError(c, err, courseNotFound)
		return
	}
	rows, err := h.Store.ListCourseAssignments(ctx, courseID)
	if err != nil {
		writeError(c, err, courseNotFound)
		return
	}
	items := make([]assignmentSummary, 0, len(rows))
	for _, r := range rows {
		items = append(items, assignmentSummary{
			ID: utils.UUIDText(r.ID), Title: r.Title, DueAt: r.DueAt.Time.UTC(),
			Points: int4Ptr(r.Points), LatePolicy: r.LatePolicy, PublishedAt: instant(r.PublishedAt),
			FileCount: r.FileCount, SubmittedCount: r.SubmittedCount,
			GradedCount: r.GradedCount, ReturnedCount: r.ReturnedCount,
		})
	}
	response.OK(c, http.StatusOK, "Assignments", items)
}

// CreateAssignment adds a draft assignment to the course.
func (h *Handler) CreateAssignment(c *gin.Context) {
	ctx := c.Request.Context()
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	courseID, ok := pathID(c)
	if !ok {
		return
	}
	body, ok := bindBody(c)
	if !ok {
		return
	}

	var id pgtype.UUID
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		if err := requireCourse(ctx, q, courseID, actor.ID, courseNotFound); err != nil {
			return err
		}
		var err error
		id, err = q.CreateAssignment(ctx, db.CreateAssignmentParams{
			CourseID:           courseID,
			Title:              body.Title,
			Instructions:       body.instructions(),
			DueLocal:           wallTime(body.DueOn, body.DueTime),
			Points:             nullableInt4(body.Points),
			LatePolicy:         body.LatePolicy,
			LatePenaltyPercent: nullableInt4(body.LatePenaltyPercent),
			LateUntilLocal:     body.lateUntilLocal(),
			CreatedBy:          actor.ID,
		})
		return err
	})
	if err != nil {
		writeError(c, err, courseNotFound)
		return
	}
	rlog.Info(c, "assignment created", "assignment_id", utils.UUIDText(id), "course_id", utils.UUIDText(courseID))
	h.respond(c, id, actor.ID, http.StatusCreated, "Assignment created")
}

// GetAssignment returns one assignment with its files.
func (h *Handler) GetAssignment(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	h.respond(c, id, actor.ID, http.StatusOK, "Assignment")
}

// UpdateAssignment replaces the assignment's details. Points can't go below a
// score already given.
func (h *Handler) UpdateAssignment(c *gin.Context) {
	ctx := c.Request.Context()
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	body, ok := bindBody(c)
	if !ok {
		return
	}

	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		if _, err := lockAssignment(ctx, q, id, actor.ID); err != nil {
			return err
		}
		maxScore, err := q.MaxAssignmentScore(ctx, id)
		if err != nil {
			return err
		}
		if given := utils.NumericPtr(maxScore); given != nil && (body.Points == nil || float64(*body.Points) < *given) {
			return fieldError("points", "Scores up to "+strconv.FormatFloat(*given, 'f', -1, 64)+" have been given; points can't go below that")
		}
		_, err = q.UpdateAssignment(ctx, db.UpdateAssignmentParams{
			ID:                 id,
			Title:              body.Title,
			Instructions:       body.instructions(),
			DueLocal:           wallTime(body.DueOn, body.DueTime),
			Points:             nullableInt4(body.Points),
			LatePolicy:         body.LatePolicy,
			LatePenaltyPercent: nullableInt4(body.LatePenaltyPercent),
			LateUntilLocal:     body.lateUntilLocal(),
		})
		return err
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "assignment updated", "assignment_id", utils.UUIDText(id))
	h.respond(c, id, actor.ID, http.StatusOK, "Assignment updated")
}

// fieldError is a request refused for one field.
func fieldError(field, message string) *fieldErrors {
	return &fieldErrors{message: message, errs: []response.FieldError{
		{Code: constants.ValidationFailed, Field: field, Message: message},
	}}
}

// PublishAssignment shows the assignment to the section's students. One
// already published keeps its first publish time.
func (h *Handler) PublishAssignment(c *gin.Context) {
	h.setPublished(c, true)
}

// UnpublishAssignment hides the assignment from students again, unless any
// has started work on it.
func (h *Handler) UnpublishAssignment(c *gin.Context) {
	h.setPublished(c, false)
}

func (h *Handler) setPublished(c *gin.Context, published bool) {
	ctx := c.Request.Context()
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		if _, err := lockAssignment(ctx, q, id, actor.ID); err != nil {
			return err
		}
		if !published {
			if err := refuseWithSubmissions(ctx, q, id, "unpublished"); err != nil {
				return err
			}
		}
		return q.SetAssignmentPublished(ctx, db.SetAssignmentPublishedParams{ID: id, Published: published})
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	message, log := "Assignment published", "assignment published"
	if !published {
		message, log = "Assignment unpublished", "assignment unpublished"
	}
	rlog.Info(c, log, "assignment_id", utils.UUIDText(id))
	h.respond(c, id, actor.ID, http.StatusOK, message)
}

// refuseWithSubmissions is a 409 when any student has started work on the
// assignment; what is refused is "unpublished" or "deleted".
func refuseWithSubmissions(ctx context.Context, q *db.Queries, id pgtype.UUID, what string) error {
	has, err := q.AssignmentHasSubmissions(ctx, id)
	if err != nil {
		return err
	}
	if has {
		return newRuleError(http.StatusConflict, constants.InUse, "Students have started work on this assignment; it can't be "+what)
	}
	return nil
}

// DeleteAssignment deletes the assignment and its files, unless any student
// has started work on it. The stored files are queued for deletion by a
// trigger.
func (h *Handler) DeleteAssignment(c *gin.Context) {
	ctx := c.Request.Context()
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		if _, err := lockAssignment(ctx, q, id, actor.ID); err != nil {
			return err
		}
		if err := refuseWithSubmissions(ctx, q, id, "deleted"); err != nil {
			return err
		}
		_, err := q.DeleteAssignment(ctx, id)
		return err
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "assignment deleted", "assignment_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Assignment deleted", nil)
}
