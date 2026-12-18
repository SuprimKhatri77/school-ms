package admissions

import (
	"context"
	"errors"
	"log/slog"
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
	"github.com/suprimkhatri77/school-ms/api/internal/email"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// Staff review: the queue of submitted applications, each one with its
// documents and history, and the decisions. Drafts stay the applicant's own:
// none of these endpoints show or change one.

const (
	statusAccepted = "accepted"
	statusRejected = "rejected"

	// revokeTimeout bounds the Redis write after accepting grants the student
	// role, as in the admin area's role changes.
	revokeTimeout = 500 * time.Millisecond
)

// decisions lists the decisions open to an application in each status. An
// accepted, rejected or withdrawn application is final.
var decisions = map[string][]string{
	statusSubmitted:   {statusShortlisted, statusWaitlisted, statusRejected, statusAccepted},
	statusShortlisted: {statusWaitlisted, statusRejected, statusAccepted},
	statusWaitlisted:  {statusShortlisted, statusRejected, statusAccepted},
}

// staffPerson matches StaffApplicantSchema: who applied, by name and email.
type staffPerson struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

// staffApplicationSummary matches StaffApplicationSummarySchema in @repo/types:
// one row of the review queue.
type staffApplicationSummary struct {
	ID          string      `json:"id"`
	Status      string      `json:"status"`
	StudentName *string     `json:"student_name"`
	Applicant   staffPerson `json:"applicant"`
	Round       ref         `json:"round"`
	SubmittedAt *time.Time  `json:"submitted_at"`
	DecidedAt   *time.Time  `json:"decided_at"`
}

// staffRound matches StaffApplicationRoundSchema: the round with the IDs the
// accept dialog needs to find its sections, and how many of its seats are taken.
type staffRound struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Program  ref    `json:"program"`
	Level    ref    `json:"level"`
	Year     ref    `json:"year"`
	Term     *ref   `json:"term"`
	Seats    *int32 `json:"seats"`
	Accepted int32  `json:"accepted"`
}

// staffEvent matches StaffApplicationEventSchema: a step or a note, with who
// did it (null once that account is gone).
type staffEvent struct {
	Action    string    `json:"action"`
	Note      *string   `json:"note"`
	ActorName *string   `json:"actor_name"`
	CreatedAt time.Time `json:"created_at"`
}

// staffEnrollment matches StaffApplicationEnrollmentSchema: the enrollment
// accepting created, while it exists.
type staffEnrollment struct {
	ID      string `json:"id"`
	Section ref    `json:"section"`
}

// staffApplicationDetail matches StaffApplicationDetailSchema in @repo/types.
type staffApplicationDetail struct {
	ID            string                `json:"id"`
	Status        string                `json:"status"`
	StudentName   *string               `json:"student_name"`
	DateOfBirth   *string               `json:"date_of_birth"`
	GuardianName  *string               `json:"guardian_name"`
	GuardianPhone *string               `json:"guardian_phone"`
	Address       *string               `json:"address"`
	Answers       map[string]any        `json:"answers"`
	Fields        []publicField         `json:"fields"`
	Documents     []applicationDocument `json:"documents"`
	SubmittedAt   *time.Time            `json:"submitted_at"`
	DecidedAt     *time.Time            `json:"decided_at"`
	UpdatedAt     time.Time             `json:"updated_at"`
	Applicant     staffPerson           `json:"applicant"`
	Round         staffRound            `json:"round"`
	Events        []staffEvent          `json:"events"`
	Enrollment    *staffEnrollment      `json:"enrollment"`
	// Decisions are the ones open to it now, in the order the UI offers them.
	Decisions []string `json:"decisions"`
}

// staffApplicationDetail reads one submitted application for staff.
// pgx.ErrNoRows means there is none, or it is still a draft.
func (s *Store) staffApplicationDetail(ctx context.Context, id pgtype.UUID) (staffApplicationDetail, error) {
	row, err := s.GetStaffApplicationView(ctx, id)
	if err != nil {
		return staffApplicationDetail{}, err
	}
	form, err := s.applicationForm(ctx, row.RoundID, id, row.Answers)
	if err != nil {
		return staffApplicationDetail{}, err
	}
	events, err := s.ListStaffApplicationEvents(ctx, id)
	if err != nil {
		return staffApplicationDetail{}, err
	}

	detail := staffApplicationDetail{
		ID:            utils.UUIDText(row.ID),
		Status:        row.Status,
		StudentName:   utils.TextPtr(row.StudentName),
		DateOfBirth:   utils.DatePtr(row.DateOfBirth),
		GuardianName:  utils.TextPtr(row.GuardianName),
		GuardianPhone: utils.TextPtr(row.GuardianPhone),
		Address:       utils.TextPtr(row.Address),
		Answers:       form.answers,
		Fields:        form.fields,
		Documents:     form.documents,
		SubmittedAt:   timePtr(row.SubmittedAt),
		DecidedAt:     timePtr(row.DecidedAt),
		UpdatedAt:     row.UpdatedAt.Time,
		Applicant:     staffPerson{Name: row.ApplicantName, Email: row.ApplicantEmail},
		Round: staffRound{
			ID:       utils.UUIDText(row.RoundID),
			Title:    row.RoundTitle,
			Program:  ref{ID: utils.UUIDText(row.ProgramID), Name: row.ProgramName},
			Level:    ref{ID: utils.UUIDText(row.ProgramLevelID), Name: row.LevelName},
			Year:     ref{ID: utils.UUIDText(row.AcademicYearID), Name: row.AcademicYearName},
			Term:     optionalTerm(row.AcademicTermID, row.AcademicTermName),
			Seats:    utils.Int4Ptr(row.RoundSeats),
			Accepted: row.RoundAccepted,
		},
		Events:    make([]staffEvent, 0, len(events)),
		Decisions: decisions[row.Status],
	}
	if detail.Decisions == nil {
		detail.Decisions = []string{}
	}
	if row.EnrollmentID.Valid {
		detail.Enrollment = &staffEnrollment{
			ID:      utils.UUIDText(row.EnrollmentID),
			Section: ref{ID: utils.UUIDText(row.SectionID), Name: row.SectionName.String},
		}
	}
	for _, e := range events {
		detail.Events = append(detail.Events, staffEvent{
			Action: e.Action, Note: utils.TextPtr(e.Note), ActorName: utils.TextPtr(e.ActorName), CreatedAt: e.CreatedAt.Time,
		})
	}
	return detail, nil
}

func (h *Handler) respondStaffApplication(c *gin.Context, id pgtype.UUID, status int, message string) {
	detail, err := h.Store.staffApplicationDetail(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	response.OK(c, status, message, detail)
}

type listStaffApplicationsQuery struct {
	validator.PageQuery
	RoundID string `form:"round_id" label:"Round" binding:"omitempty,uuid"`
	Status  string `form:"status" label:"Status" binding:"omitempty,oneof=submitted shortlisted waitlisted accepted rejected withdrawn"`
}

// ListStaffApplications returns a page of the review queue, oldest submission
// first, so the ones waiting longest come first. Round and status filters are
// optional.
func (h *Handler) ListStaffApplications(c *gin.Context) {
	ctx := c.Request.Context()
	query, ok := validator.BindQuery[listStaffApplicationsQuery](c)
	if !ok {
		return
	}
	page, limit, offset := query.Normalized()
	roundID := utils.ToNullableUUID(query.RoundID)
	status := utils.ToNullableText(query.Status)

	rows, err := h.Store.ListStaffApplications(ctx, db.ListStaffApplicationsParams{
		RoundID: roundID,
		Status:  status,
		Limit:   pgtype.Int4{Int32: int32(limit), Valid: true},
		Offset:  pgtype.Int4{Int32: int32(offset), Valid: true},
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	total, err := h.Store.CountStaffApplications(ctx, db.CountStaffApplicationsParams{RoundID: roundID, Status: status})
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]staffApplicationSummary, 0, len(rows))
	for _, r := range rows {
		items = append(items, staffApplicationSummary{
			ID:          utils.UUIDText(r.ID),
			Status:      r.Status,
			StudentName: utils.TextPtr(r.StudentName),
			Applicant:   staffPerson{Name: r.ApplicantName, Email: r.ApplicantEmail},
			Round:       ref{ID: utils.UUIDText(r.RoundID), Name: r.RoundTitle},
			SubmittedAt: timePtr(r.SubmittedAt),
			DecidedAt:   timePtr(r.DecidedAt),
		})
	}
	c.JSON(http.StatusOK, response.Body{
		Success: true,
		Message: "Applications",
		Data:    items,
		Meta:    response.NewPaginationMeta(int(total), page, limit),
	})
}

// GetStaffApplication returns one submitted application with its answers,
// documents, history and staff notes.
func (h *Handler) GetStaffApplication(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	h.respondStaffApplication(c, id, http.StatusOK, "Application")
}

// GetStaffDocumentLink gives staff a short-lived link to a file of a submitted
// application.
func (h *Handler) GetStaffDocumentLink(c *gin.Context) {
	id, documentID, ok := documentPathIDs(c)
	if !ok || !uploads.Available(c, h.Files) {
		return
	}
	key, err := h.Store.GetStaffApplicationDocument(c.Request.Context(), db.GetStaffApplicationDocumentParams{
		ApplicationID: id, RoundDocumentID: documentID,
	})
	if err != nil {
		writeError(c, err, "No file is uploaded for this document")
		return
	}
	uploads.WriteLink(c, h.Files, key)
}

// optionalNote trims a note; a blank one is no note.
func optionalNote(note *string) pgtype.Text {
	if note == nil {
		return pgtype.Text{}
	}
	trimmed := strings.TrimSpace(*note)
	return pgtype.Text{String: trimmed, Valid: trimmed != ""}
}

type noteRequest struct {
	Note string `json:"note" label:"Note" binding:"required,max=2000"`
}

// AddNote records a staff note on a submitted application. Applicants never
// see notes.
func (h *Handler) AddNote(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[noteRequest](c)
	if !ok {
		return
	}
	note := optionalNote(&req.Note)
	if !note.Valid {
		writeError(c, fieldError("note", "Write a note"), "")
		return
	}
	err := database.InTx(c.Request.Context(), h.Store.conn, func(q *db.Queries) error {
		// Only for a submitted application; the row can't go back to draft.
		if _, err := q.GetApplicationRoundID(c.Request.Context(), id); err != nil {
			return err
		}
		return q.InsertStaffApplicationEvent(c.Request.Context(), db.InsertStaffApplicationEventParams{
			ApplicationID: id, ActorID: actor.ID, Action: "note", Note: note,
		})
	})
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application note added", "application_id", utils.UUIDText(id))
	h.respondStaffApplication(c, id, http.StatusCreated, "Note added")
}

type decisionRequest struct {
	Decision string  `json:"decision" label:"Decision" binding:"required,oneof=shortlisted waitlisted rejected"`
	Note     *string `json:"note" label:"Note" binding:"omitempty,max=2000"`
}

// decided is what an applicant is told after a decision is committed.
type decided struct {
	applicantID pgtype.UUID
	roundTitle  string
	studentName string
	section     string
	// grantedStudent is whether accepting made the account a student.
	grantedStudent bool
	// endedImpersonations are the sessions impersonating the user that the
	// role change ended.
	endedImpersonations []pgtype.UUID
}

// lockForDecision locks the application's round, then the application, in the
// order the applicant's own writes take them (see lockDraft), and checks the
// decision is open to it. forUpdate locks the round for update, for accepting,
// which counts its seats.
func lockForDecision(ctx context.Context, q *db.Queries, id pgtype.UUID, decision string, forUpdate bool) (db.AdmissionRound, db.Application, error) {
	roundID, err := q.GetApplicationRoundID(ctx, id)
	if err != nil {
		return db.AdmissionRound{}, db.Application{}, err
	}
	var round db.AdmissionRound
	if forUpdate {
		round, err = q.GetAdmissionRoundForUpdate(ctx, roundID)
	} else {
		round, err = q.GetAdmissionRoundForShare(ctx, roundID)
	}
	if err != nil {
		return db.AdmissionRound{}, db.Application{}, err
	}
	app, err := q.LockApplication(ctx, id)
	if err != nil {
		return db.AdmissionRound{}, db.Application{}, err
	}
	if err := decisionAllowed(app.Status, decision); err != nil {
		return db.AdmissionRound{}, db.Application{}, err
	}
	return round, app, nil
}

// decisionAllowed explains why a decision isn't open to an application in
// status, or returns nil.
func decisionAllowed(status, decision string) error {
	for _, d := range decisions[status] {
		if d == decision {
			return nil
		}
	}
	switch status {
	case statusAccepted, statusRejected:
		return newRuleError(http.StatusConflict, constants.ApplicationLocked, "This application already has a final decision")
	case statusWithdrawn:
		return newRuleError(http.StatusConflict, constants.ApplicationLocked, "The applicant withdrew this application")
	case decision:
		return newRuleError(http.StatusConflict, constants.ApplicationLocked, "The application is already "+decision)
	}
	return newRuleError(http.StatusConflict, constants.ApplicationLocked, "This decision isn't open to the application now")
}

// DecideApplication shortlists, waitlists or rejects an application, with an
// optional note for staff, and emails the applicant.
func (h *Handler) DecideApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[decisionRequest](c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	var done decided
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		round, app, err := lockForDecision(ctx, q, id, req.Decision, false)
		if err != nil {
			return err
		}
		if err := q.DecideApplication(ctx, db.DecideApplicationParams{ID: id, Status: req.Decision}); err != nil {
			return err
		}
		done = decided{applicantID: app.ApplicantID, roundTitle: round.Title, studentName: app.StudentName.String}
		return q.InsertStaffApplicationEvent(ctx, db.InsertStaffApplicationEventParams{
			ApplicationID: id, ActorID: actor.ID, Action: req.Decision, Note: optionalNote(req.Note),
		})
	})
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application decided", "application_id", utils.UUIDText(id), "decision", req.Decision)
	h.sendDecisionEmail(c, id, req.Decision, done)
	h.respondStaffApplication(c, id, http.StatusOK, decisionMessages[req.Decision])
}

var decisionMessages = map[string]string{
	statusShortlisted: "Application shortlisted",
	statusWaitlisted:  "Application waitlisted",
	statusRejected:    "Application rejected",
	statusAccepted:    "Application accepted",
}

type acceptRequest struct {
	SectionID  string  `json:"section_id" label:"Section" binding:"required,uuid"`
	RollNumber *string `json:"roll_number" label:"Roll number" binding:"omitempty,max=20"`
	Note       *string `json:"note" label:"Note" binding:"omitempty,max=2000"`
}

// AcceptApplication accepts an application into a section of the round's
// level, year and term: in one transaction it checks the round's seats and the
// section's capacity, makes the account a student and enrolls it. The
// applicant's tokens are then revoked, so the new role applies on their next
// request, and they are emailed.
func (h *Handler) AcceptApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[acceptRequest](c)
	if !ok {
		return
	}
	done, err := h.Store.accept(c.Request.Context(), id, actor.ID, req)
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application accepted", "application_id", utils.UUIDText(id), "section_id", req.SectionID)
	if done.grantedStudent {
		h.revokeTokens(c, done.applicantID)
	}
	h.revokeImpersonations(c, done.endedImpersonations)
	h.sendDecisionEmail(c, id, statusAccepted, done)
	h.respondStaffApplication(c, id, http.StatusOK, decisionMessages[statusAccepted])
}

// accept runs the acceptance. Locks are taken round, application, section,
// then the role-change lock and the user (in grantRole), so concurrent accepts of one round take its
// seats one at a time, and a round edit can't lower the seats meanwhile.
func (s *Store) accept(ctx context.Context, id, actorID pgtype.UUID, req *acceptRequest) (decided, error) {
	var done decided
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		round, app, err := lockForDecision(ctx, q, id, statusAccepted, true)
		if err != nil {
			return err
		}
		section, err := q.GetSectionForUpdate(ctx, utils.ToNullableUUID(req.SectionID))
		if errors.Is(err, pgx.ErrNoRows) {
			return fieldError("section_id", "The section doesn't exist")
		}
		if err != nil {
			return err
		}
		if section.ProgramLevelID != round.ProgramLevelID || section.AcademicYearID != round.AcademicYearID ||
			section.AcademicTermID != round.AcademicTermID {
			return newRuleError(http.StatusBadRequest, constants.SectionNotInRound,
				"Choose a section of the round's level, year and term")
		}
		if round.Seats.Valid {
			accepted, err := q.CountAcceptedApplications(ctx, round.ID)
			if err != nil {
				return err
			}
			if accepted >= round.Seats.Int32 {
				return newRuleError(http.StatusConflict, constants.RoundFull, "Every seat of this round is taken")
			}
		}
		if section.Capacity.Valid {
			active, err := q.CountActiveEnrollments(ctx, section.ID)
			if err != nil {
				return err
			}
			if active >= section.Capacity.Int32 {
				return newRuleError(http.StatusConflict, constants.SectionFull, "The section is full")
			}
		}

		// Granting a role, like the admin area's role changes, needs the actor
		// to still be an admin in the database, not only in their token.
		if err := q.AcquireRoleChangeLock(ctx); err != nil {
			return err
		}
		actor, err := q.GetUserByID(ctx, actorID)
		if err != nil {
			return err
		}
		if !constants.HasAnyRole(actor.Roles, constants.AdminRoles...) {
			return newRuleError(http.StatusForbidden, constants.Forbidden, "Insufficient permissions")
		}
		granted, err := grantRole(ctx, q, app.ApplicantID, constants.RoleStudent, actorID)
		if err != nil {
			return err
		}
		var ended []pgtype.UUID
		if granted {
			// As after a role change in the admin area: sessions impersonating
			// the user end, since their tokens stop working.
			ended, err = q.EndImpersonationsOfUser(ctx, db.EndImpersonationsOfUserParams{
				UserID: app.ApplicantID, EndReason: pgtype.Text{String: "roles_changed", Valid: true},
			})
			if err != nil {
				return err
			}
		}
		enrolledOn, err := enrollmentStart(ctx, q, section.ID)
		if err != nil {
			return err
		}
		enrollment, err := q.CreateEnrollment(ctx, db.CreateEnrollmentParams{
			StudentID:  app.ApplicantID,
			SectionID:  section.ID,
			RollNumber: utils.OptionalText(req.RollNumber),
			EnrolledOn: enrolledOn,
		})
		if err != nil {
			return err
		}
		if err := q.DecideApplication(ctx, db.DecideApplicationParams{
			ID: id, Status: statusAccepted, EnrollmentID: enrollment.ID,
		}); err != nil {
			return err
		}
		done = decided{
			applicantID: app.ApplicantID, roundTitle: round.Title, studentName: app.StudentName.String,
			section: section.Name, grantedStudent: granted, endedImpersonations: ended,
		}
		return q.InsertStaffApplicationEvent(ctx, db.InsertStaffApplicationEventParams{
			ApplicationID: id, ActorID: actorID, Action: statusAccepted, Note: optionalNote(req.Note),
		})
	})
	return done, err
}

// enrollmentStart is the day an accepted student's enrollment starts: today,
// or the first day of the section's term or year when that is later, as
// rounds usually admit for the coming year.
func enrollmentStart(ctx context.Context, q *db.Queries, sectionID pgtype.UUID) (pgtype.Date, error) {
	today, err := q.InstitutionToday(ctx)
	if err != nil {
		return pgtype.Date{}, err
	}
	start, err := q.GetSectionStartsOn(ctx, sectionID)
	if err != nil {
		return pgtype.Date{}, err
	}
	if start.Time.After(today.Time) {
		return start, nil
	}
	return today, nil
}

// revokeTokens makes the applicant's access tokens invalid, so their next
// request refreshes and picks up the student role. A failure is only logged:
// the tokens expire within minutes anyway.
func (h *Handler) revokeTokens(c *gin.Context, userID pgtype.UUID) {
	if h.Revoker == nil {
		return
	}
	id := utils.UUIDText(userID)
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()
	if err := h.Revoker.RevokeTokensBefore(ctx, id, time.Now(), session.RevocationTTL(h.Config.AccessTokenTTL)); err != nil {
		rlog.Error(c, "failed to revoke tokens after accepting an application", err, "user_id", id)
	}
}

// revokeImpersonations makes the tokens of ended impersonations invalid. A
// failure is only logged: they expire within ImpersonationTTL anyway.
func (h *Handler) revokeImpersonations(c *gin.Context, ids []pgtype.UUID) {
	if h.Revoker == nil || len(ids) == 0 {
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()
	for _, id := range ids {
		if err := h.Revoker.RevokeSession(ctx, utils.UUIDText(id), session.ImpersonationTTL); err != nil {
			rlog.Error(c, "failed to revoke an ended impersonation", err, "impersonation_id", utils.UUIDText(id))
		}
	}
	rlog.Info(c, "impersonations ended", "count", len(ids))
}

// sendDecisionEmail tells the applicant about a committed decision. A failure
// is only logged: the decision stands either way.
func (h *Handler) sendDecisionEmail(c *gin.Context, id pgtype.UUID, decision string, done decided) {
	user, err := h.Store.GetUserByID(c.Request.Context(), done.applicantID)
	if err != nil {
		rlog.Error(c, "load applicant for decision email", err)
		return
	}
	link := strings.TrimRight(h.Config.FrontendURL, "/") + "/apply/" + utils.UUIDText(id)
	requestID := c.GetString(constants.RequestIDKey)
	h.Jobs.Go("application decision email", func(ctx context.Context) {
		msg, err := email.ApplicationDecisionEmail(user.Email, user.Name, decision, done.roundTitle, done.studentName, done.section, link)
		if err == nil {
			err = h.Mailer.Send(ctx, msg)
		}
		if err != nil {
			slog.Error("failed to send application decision email", "request_id", requestID, "decision", decision, "error", err)
		}
	})
}
