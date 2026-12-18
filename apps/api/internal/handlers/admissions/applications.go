package admissions

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"regexp"
	"slices"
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
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// Application statuses the applicant's actions depend on.
const (
	statusDraft       = "draft"
	statusSubmitted   = "submitted"
	statusShortlisted = "shortlisted"
	statusWaitlisted  = "waitlisted"
	statusWithdrawn   = "withdrawn"
)

// applicantRound matches ApplicantRoundSchema in @repo/types: the round an
// application is to, by names, with its state today.
type applicantRound struct {
	ID       string      `json:"id"`
	Title    string      `json:"title"`
	Program  publicName  `json:"program"`
	Level    publicName  `json:"level"`
	Year     publicName  `json:"year"`
	Term     *publicName `json:"term"`
	OpensOn  string      `json:"opens_on"`
	ClosesOn string      `json:"closes_on"`
	State    string      `json:"state"`
}

// applicationSummary matches ApplicationSummarySchema in @repo/types.
type applicationSummary struct {
	ID          string         `json:"id"`
	Status      string         `json:"status"`
	Round       applicantRound `json:"round"`
	StudentName *string        `json:"student_name"`
	SubmittedAt *time.Time     `json:"submitted_at"`
	DecidedAt   *time.Time     `json:"decided_at"`
	UpdatedAt   time.Time      `json:"updated_at"`
}

// applicationEvent matches ApplicationEventSchema. Staff notes are never in it.
type applicationEvent struct {
	Action    string    `json:"action"`
	CreatedAt time.Time `json:"created_at"`
}

// applicationDetail matches ApplicationDetailSchema in @repo/types.
type applicationDetail struct {
	applicationSummary
	DateOfBirth   *string               `json:"date_of_birth"`
	GuardianName  *string               `json:"guardian_name"`
	GuardianPhone *string               `json:"guardian_phone"`
	Address       *string               `json:"address"`
	Answers       map[string]any        `json:"answers"`
	Fields        []publicField         `json:"fields"`
	Documents     []applicationDocument `json:"documents"`
	Editable      bool                  `json:"editable"`
	Withdrawable  bool                  `json:"withdrawable"`
	Events        []applicationEvent    `json:"events"`
}

func timePtr(t pgtype.Timestamptz) *time.Time {
	if !t.Valid {
		return nil
	}
	return &t.Time
}

func newApplicationSummary(r db.ListApplicantApplicationsRow, today pgtype.Date) applicationSummary {
	var term *publicName
	if r.AcademicTermName.Valid {
		term = &publicName{Name: r.AcademicTermName.String}
	}
	return applicationSummary{
		ID:     utils.UUIDText(r.ID),
		Status: r.Status,
		Round: applicantRound{
			ID:       utils.UUIDText(r.RoundID),
			Title:    r.RoundTitle,
			Program:  publicName{Name: r.ProgramName},
			Level:    publicName{Name: r.LevelName},
			Year:     publicName{Name: r.AcademicYearName},
			Term:     term,
			OpensOn:  utils.DateText(r.OpensOn),
			ClosesOn: utils.DateText(r.ClosesOn),
			State:    roundState(r.RoundPublishedAt, r.OpensOn, r.ClosesOn, today),
		},
		StudentName: utils.TextPtr(r.StudentName),
		SubmittedAt: timePtr(r.SubmittedAt),
		DecidedAt:   timePtr(r.DecidedAt),
		UpdatedAt:   r.UpdatedAt.Time,
	}
}

// applicationDetail reads one of the applicant's applications with its round's
// form and the steps it has been through. Someone else's is not found.
func (s *Store) applicationDetail(ctx context.Context, id, applicantID pgtype.UUID) (applicationDetail, error) {
	row, err := s.GetApplicantApplicationView(ctx, db.GetApplicantApplicationViewParams{ID: id, ApplicantID: applicantID})
	if err != nil {
		return applicationDetail{}, err
	}
	today, err := s.InstitutionToday(ctx)
	if err != nil {
		return applicationDetail{}, err
	}
	form, err := s.applicationForm(ctx, row.RoundID, id, row.Answers)
	if err != nil {
		return applicationDetail{}, err
	}
	events, err := s.ListApplicantApplicationEvents(ctx, id)
	if err != nil {
		return applicationDetail{}, err
	}

	summary := newApplicationSummary(db.ListApplicantApplicationsRow{
		ID: row.ID, Status: row.Status, StudentName: row.StudentName, SubmittedAt: row.SubmittedAt,
		DecidedAt: row.DecidedAt, UpdatedAt: row.UpdatedAt, RoundID: row.RoundID, RoundTitle: row.RoundTitle,
		RoundPublishedAt: row.RoundPublishedAt, OpensOn: row.OpensOn, ClosesOn: row.ClosesOn,
		ProgramName: row.ProgramName, LevelName: row.LevelName, AcademicYearName: row.AcademicYearName,
		AcademicTermName: row.AcademicTermName,
	}, today)

	detail := applicationDetail{
		applicationSummary: summary,
		DateOfBirth:        utils.DatePtr(row.DateOfBirth),
		GuardianName:       utils.TextPtr(row.GuardianName),
		GuardianPhone:      utils.TextPtr(row.GuardianPhone),
		Address:            utils.TextPtr(row.Address),
		Answers:            form.answers,
		Fields:             form.fields,
		Documents:          form.documents,
		Editable:           row.Status == statusDraft && summary.Round.State == stateOpen,
		Withdrawable:       withdrawable(row.Status),
		Events:             make([]applicationEvent, 0, len(events)),
	}
	for _, e := range events {
		detail.Events = append(detail.Events, applicationEvent{Action: e.Action, CreatedAt: e.CreatedAt.Time})
	}
	return detail, nil
}

// filledForm is an application's answers, the round's questions and the
// documents it asks for, each with the file uploaded for it.
type filledForm struct {
	answers   map[string]any
	fields    []publicField
	documents []applicationDocument
}

// applicationForm reads the form of the round and the application's answers
// and files, for the applicant's and the staff's views alike.
func (s *Store) applicationForm(ctx context.Context, roundID, id pgtype.UUID, answers []byte) (filledForm, error) {
	fields, err := s.ListRoundFields(ctx, roundID)
	if err != nil {
		return filledForm{}, err
	}
	documents, err := s.ListRoundDocuments(ctx, roundID)
	if err != nil {
		return filledForm{}, err
	}
	files, err := s.ListApplicationDocuments(ctx, id)
	if err != nil {
		return filledForm{}, err
	}
	var stored map[string]any
	if err := json.Unmarshal(answers, &stored); err != nil {
		return filledForm{}, err
	}

	form := filledForm{
		// Only answers that still fit the form, as submit would keep them.
		answers:   keepFittingAnswers(fields, stored),
		fields:    make([]publicField, 0, len(fields)),
		documents: make([]applicationDocument, 0, len(documents)),
	}
	for _, f := range newRoundFields(fields) {
		form.fields = append(form.fields, publicField{
			ID: f.ID, Label: f.Label, Help: f.Help, Kind: f.Kind, Options: f.Options, Required: f.Required,
		})
	}
	uploaded := make(map[string]*applicationFile, len(files))
	for _, f := range files {
		uploaded[utils.UUIDText(f.RoundDocumentID)] = &applicationFile{
			FileName: f.FileName, ContentType: f.ContentType, SizeBytes: f.SizeBytes, UploadedAt: f.UploadedAt.Time,
		}
	}
	for _, d := range newRoundDocuments(documents) {
		form.documents = append(form.documents, applicationDocument{
			publicDocument: publicDocument{ID: d.ID, Name: d.Name, Help: d.Help, Required: d.Required},
			File:           uploaded[d.ID],
		})
	}
	return form, nil
}

// withdrawable is whether an application is waiting for a decision.
func withdrawable(status string) bool {
	return status == statusSubmitted || status == statusShortlisted || status == statusWaitlisted
}

func (h *Handler) respondApplication(c *gin.Context, id, applicantID pgtype.UUID, status int, message string) {
	detail, err := h.Store.applicationDetail(c.Request.Context(), id, applicantID)
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	response.OK(c, status, message, detail)
}

// StartApplication begins the caller's application to a round that is open
// today. Starting again returns the one they have.
func (h *Handler) StartApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	roundID, ok := pathID(c)
	if !ok {
		return
	}
	app, created, err := h.Store.StartApplication(c.Request.Context(), roundID, actor.ID)
	if err != nil {
		writeError(c, err, "Admission round not found")
		return
	}
	if !created {
		h.respondApplication(c, app.ID, actor.ID, http.StatusOK, "Application")
		return
	}
	rlog.Info(c, "application started", "application_id", utils.UUIDText(app.ID), "round_id", utils.UUIDText(roundID))
	h.respondApplication(c, app.ID, actor.ID, http.StatusCreated, "Application started")
}

// StartApplication creates the draft with the round locked, so the round can't
// be unpublished or its form changed between the check and the insert, and
// makes the user an applicant.
//
// The role is for where the person lands after signing in and for staff to see.
// The applicant endpoints don't need it, so the user's tokens aren't revoked
// when it is granted.
func (s *Store) StartApplication(ctx context.Context, roundID, userID pgtype.UUID) (db.Application, bool, error) {
	var app db.Application
	created := false
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		round, err := q.GetAdmissionRoundForShare(ctx, roundID)
		if err != nil {
			return err
		}
		existing, err := q.GetApplicantRoundApplication(ctx, db.GetApplicantRoundApplicationParams{RoundID: roundID, ApplicantID: userID})
		if err == nil {
			app = existing
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		// An unpublished round isn't there for applicants, as on the public pages.
		if !round.PublishedAt.Valid {
			return pgx.ErrNoRows
		}

		today, err := q.InstitutionToday(ctx)
		if err != nil {
			return err
		}
		if roundState(round.PublishedAt, round.OpensOn, round.ClosesOn, today) != stateOpen {
			return newRuleError(http.StatusConflict, constants.RoundNotOpen, "This round isn't taking applications")
		}

		app, err = q.InsertApplication(ctx, db.InsertApplicationParams{RoundID: roundID, ApplicantID: userID})
		if errors.Is(err, pgx.ErrNoRows) {
			// A second request from the same person got there first.
			app, err = q.GetApplicantRoundApplication(ctx, db.GetApplicantRoundApplicationParams{RoundID: roundID, ApplicantID: userID})
			return err
		}
		if err != nil {
			return err
		}
		created = true
		_, err = grantRole(ctx, q, userID, constants.RoleApplicant, userID)
		return err
	})
	return app, created, err
}

// grantRole adds a role the way the admin area changes roles: under the same
// lock, with the user locked and an event naming who did it. It reports
// whether the user didn't have the role yet.
//
// The roles are read only once the user is locked: a role an admin is taking
// away at the same time is then seen as gone, not skipped as already there.
func grantRole(ctx context.Context, q *db.Queries, userID pgtype.UUID, role string, actorID pgtype.UUID) (bool, error) {
	if err := q.AcquireRoleChangeLock(ctx); err != nil {
		return false, err
	}
	user, err := q.GetUserByIDForUpdate(ctx, userID)
	if err != nil {
		return false, err
	}
	if constants.HasAnyRole(user.Roles, role) {
		return false, nil
	}
	roles := constants.NormalizeRoles(append(slices.Clone(user.Roles), role))
	if _, err := q.SetUserRoles(ctx, db.SetUserRolesParams{ID: userID, Roles: roles}); err != nil {
		return false, err
	}
	err = q.InsertUserRoleEvents(ctx, db.InsertUserRoleEventsParams{
		UserID: userID, Action: "granted", ActorID: actorID, Roles: []string{role},
	})
	return err == nil, err
}

// ListApplications returns the caller's applications, newest first. It isn't
// paginated: the query stops at 50, far more than anyone applies to.
func (h *Handler) ListApplications(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	today, err := h.Store.InstitutionToday(ctx)
	if err != nil {
		writeError(c, err, "")
		return
	}
	rows, err := h.Store.ListApplicantApplications(ctx, actor.ID)
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]applicationSummary, 0, len(rows))
	for _, row := range rows {
		items = append(items, newApplicationSummary(row, today))
	}
	response.OK(c, http.StatusOK, "Applications", items)
}

// GetApplication returns one of the caller's applications.
func (h *Handler) GetApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	h.respondApplication(c, id, actor.ID, http.StatusOK, "Application")
}

// applicationLocked is the refusal for a change the application's status or
// round no longer allows.
func applicationLocked(status, roundState string) *ruleError {
	switch {
	case status == statusWithdrawn:
		return newRuleError(http.StatusConflict, constants.ApplicationLocked, "This application was withdrawn and can't change")
	case status != statusDraft:
		return newRuleError(http.StatusConflict, constants.ApplicationLocked, "This application has been submitted and can't change")
	case roundState == stateClosed:
		return newRuleError(http.StatusConflict, constants.ApplicationLocked, "This round has closed")
	default:
		return newRuleError(http.StatusConflict, constants.ApplicationLocked, "This round isn't taking applications")
	}
}

// lockedDraft is an application locked for change, with its round's form, found
// to be a draft of a round that is open today.
type lockedDraft struct {
	app    db.Application
	round  db.AdmissionRound
	today  pgtype.Date
	fields []db.ListRoundFieldsRow
}

// lockDraft locks the round FOR SHARE and then the applicant's application FOR
// UPDATE, and reads the round's fields. The share lock waits for an admin
// editing the form (FOR UPDATE) and holds it off until this transaction ends,
// so an application never saves or submits against a form that changes under
// it. It is refused unless the application is a draft and the round is open.
func lockDraft(ctx context.Context, q *db.Queries, id, applicantID pgtype.UUID) (lockedDraft, error) {
	roundID, err := q.GetApplicantApplicationRoundID(ctx, db.GetApplicantApplicationRoundIDParams{ID: id, ApplicantID: applicantID})
	if err != nil {
		return lockedDraft{}, err
	}
	round, err := q.GetAdmissionRoundForShare(ctx, roundID)
	if err != nil {
		return lockedDraft{}, err
	}
	app, err := q.LockApplicantApplication(ctx, db.LockApplicantApplicationParams{ID: id, ApplicantID: applicantID})
	if err != nil {
		return lockedDraft{}, err
	}
	today, err := q.InstitutionToday(ctx)
	if err != nil {
		return lockedDraft{}, err
	}
	state := roundState(round.PublishedAt, round.OpensOn, round.ClosesOn, today)
	if app.Status != statusDraft || state != stateOpen {
		return lockedDraft{}, applicationLocked(app.Status, state)
	}
	fields, err := q.ListRoundFields(ctx, roundID)
	if err != nil {
		return lockedDraft{}, err
	}
	return lockedDraft{app: app, round: round, today: today, fields: fields}, nil
}

// phonePattern is what a phone number may hold: digits, spaces and + - ( ).
var phonePattern = regexp.MustCompile(`^[0-9 +\-()]+$`)

type saveApplicationRequest struct {
	StudentName   *string        `json:"student_name" label:"Student name" binding:"omitempty,max=120"`
	DateOfBirth   *string        `json:"date_of_birth" label:"Date of birth" binding:"omitempty,date_format"`
	GuardianName  *string        `json:"guardian_name" label:"Guardian name" binding:"omitempty,max=120"`
	GuardianPhone *string        `json:"guardian_phone" label:"Guardian phone" binding:"omitempty,max=30"`
	Address       *string        `json:"address" label:"Address" binding:"omitempty,max=300"`
	Answers       map[string]any `json:"answers" label:"Answers" binding:"required,max=100"`
}

// check applies the rules a struct tag can't, and checks each answer against
// its field. It returns the answers to keep: blank ones are dropped.
func (r *saveApplicationRequest) check(today pgtype.Date, fields []db.ListRoundFieldsRow) (map[string]any, formErrors) {
	var errs formErrors

	if r.GuardianPhone != nil && *r.GuardianPhone != "" && !phonePattern.MatchString(*r.GuardianPhone) {
		errs.add("guardian_phone", "Use digits, spaces, + - ( ) only")
	}
	if r.DateOfBirth != nil && *r.DateOfBirth != "" {
		if born, err := time.Parse(time.DateOnly, *r.DateOfBirth); err == nil && born.After(today.Time) {
			errs.add("date_of_birth", "The date of birth can't be in the future")
		}
	}

	byID := fieldsByID(fields)
	ids := make([]string, 0, len(r.Answers))
	for id := range r.Answers {
		ids = append(ids, id)
	}
	slices.Sort(ids)
	kept := make(map[string]any, len(r.Answers))
	for _, id := range ids {
		f, known := byID[id]
		if !known {
			errs.add("answers."+id, "This question isn't on the form")
			continue
		}
		cleaned, answered, message := cleanAnswer(f, r.Answers[id])
		switch {
		case message != "":
			errs.add("answers."+id, message)
		case answered:
			kept[id] = cleaned
		}
	}
	return kept, errs
}

// SaveApplication saves the draft: the basic details and answers sent replace
// what was there, and what is left out is cleared. Required answers are only
// checked on submit.
func (h *Handler) SaveApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[saveApplicationRequest](c)
	if !ok {
		return
	}
	if err := h.Store.SaveApplication(c.Request.Context(), id, actor.ID, req); err != nil {
		writeError(c, err, "Application not found")
		return
	}
	h.respondApplication(c, id, actor.ID, http.StatusOK, "Application saved")
}

func (s *Store) SaveApplication(ctx context.Context, id, applicantID pgtype.UUID, req *saveApplicationRequest) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		draft, err := lockDraft(ctx, q, id, applicantID)
		if err != nil {
			return err
		}
		answers, errs := req.check(draft.today, draft.fields)
		if len(errs) > 0 {
			return &fieldErrors{message: "Invalid request body", errs: errs}
		}
		encoded, err := json.Marshal(answers)
		if err != nil {
			return err
		}
		return q.SaveApplicationDraft(ctx, db.SaveApplicationDraftParams{
			ID:            id,
			StudentName:   utils.OptionalText(req.StudentName),
			DateOfBirth:   utils.PtrToNullableDate(req.DateOfBirth),
			GuardianName:  utils.OptionalText(req.GuardianName),
			GuardianPhone: utils.OptionalText(req.GuardianPhone),
			Address:       utils.OptionalText(req.Address),
			Answers:       encoded,
		})
	})
}

// Submission is what the confirmation email needs from a submitted application.
type Submission struct {
	RoundTitle  string
	StudentName string
}

// SubmitApplication sends the draft in for a decision once the basic details
// and every required answer are there.
func (h *Handler) SubmitApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	done, err := h.Store.SubmitApplication(c.Request.Context(), id, actor.ID)
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application submitted", "application_id", utils.UUIDText(id))
	h.sendSubmittedEmail(c, actor.ID, id, done)
	h.respondApplication(c, id, actor.ID, http.StatusOK, "Application submitted")
}

func (s *Store) SubmitApplication(ctx context.Context, id, applicantID pgtype.UUID) (Submission, error) {
	var done Submission
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		draft, err := lockDraft(ctx, q, id, applicantID)
		if err != nil {
			return err
		}
		var stored map[string]any
		if err := json.Unmarshal(draft.app.Answers, &stored); err != nil {
			return err
		}
		answers := keepFittingAnswers(draft.fields, stored)

		var errs formErrors
		app := draft.app
		for _, basic := range []struct {
			field, message string
			missing        bool
		}{
			{"student_name", "Enter the student's name", !app.StudentName.Valid},
			{"date_of_birth", "Enter the date of birth", !app.DateOfBirth.Valid},
			{"guardian_name", "Enter the guardian's name", !app.GuardianName.Valid},
			{"guardian_phone", "Enter the guardian's phone number", !app.GuardianPhone.Valid},
			{"address", "Enter the address", !app.Address.Valid},
		} {
			if basic.missing {
				errs.add(basic.field, basic.message)
			}
		}
		for _, f := range draft.fields {
			fieldID := utils.UUIDText(f.ID)
			if _, answered := answers[fieldID]; f.Required && !answered {
				errs.add("answers."+fieldID, f.Label+" is required")
			}
		}
		documents, err := q.ListRoundDocuments(ctx, draft.round.ID)
		if err != nil {
			return err
		}
		files, err := q.ListApplicationDocuments(ctx, id)
		if err != nil {
			return err
		}
		uploaded := make(map[[16]byte]bool, len(files))
		for _, f := range files {
			uploaded[f.RoundDocumentID.Bytes] = true
		}
		for _, d := range documents {
			if d.Required && !uploaded[d.ID.Bytes] {
				errs.add("documents."+utils.UUIDText(d.ID), d.Name+" is required")
			}
		}
		if len(errs) > 0 {
			return &fieldErrors{message: "Fill in the required answers and documents first", errs: errs}
		}

		encoded, err := json.Marshal(answers)
		if err != nil {
			return err
		}
		if err := q.SubmitApplication(ctx, db.SubmitApplicationParams{ID: id, Answers: encoded}); err != nil {
			return err
		}
		if err := q.InsertApplicationEvent(ctx, db.InsertApplicationEventParams{
			ApplicationID: id, ActorID: applicantID, Action: "submitted",
		}); err != nil {
			return err
		}
		done = Submission{RoundTitle: draft.round.Title, StudentName: app.StudentName.String}
		return nil
	})
	return done, err
}

// sendSubmittedEmail confirms the submission after it has been committed. A
// failure is only logged: the application is in either way.
func (h *Handler) sendSubmittedEmail(c *gin.Context, userID, id pgtype.UUID, done Submission) {
	user, err := h.Store.GetUserByID(c.Request.Context(), userID)
	if err != nil {
		rlog.Error(c, "load applicant for confirmation email", err)
		return
	}
	// Built from configuration rather than request headers, like the auth links.
	link := strings.TrimRight(h.Config.FrontendURL, "/") + "/apply/" + utils.UUIDText(id)
	requestID := c.GetString(constants.RequestIDKey)
	h.Jobs.Go("application confirmation email", func(ctx context.Context) {
		msg, err := email.ApplicationSubmittedEmail(user.Email, user.Name, done.RoundTitle, done.StudentName, link)
		if err == nil {
			err = h.Mailer.Send(ctx, msg)
		}
		if err != nil {
			slog.Error("failed to send application confirmation email", "request_id", requestID, "error", err)
		}
	})
}

// WithdrawApplication takes back an application that is waiting for a decision.
// It works after the round has closed.
func (h *Handler) WithdrawApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	err := database.InTx(c.Request.Context(), h.Store.conn, func(q *db.Queries) error {
		app, err := q.LockApplicantApplication(c.Request.Context(), db.LockApplicantApplicationParams{ID: id, ApplicantID: actor.ID})
		if err != nil {
			return err
		}
		if !withdrawable(app.Status) {
			return newRuleError(http.StatusConflict, constants.ApplicationLocked, "Only an application waiting for a decision can be withdrawn")
		}
		if err := q.WithdrawApplication(c.Request.Context(), id); err != nil {
			return err
		}
		return q.InsertApplicationEvent(c.Request.Context(), db.InsertApplicationEventParams{
			ApplicationID: id, ActorID: actor.ID, Action: "withdrawn",
		})
	})
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application withdrawn", "application_id", utils.UUIDText(id))
	h.respondApplication(c, id, actor.ID, http.StatusOK, "Application withdrawn")
}

// DeleteApplication deletes a draft. Anything submitted stays on record.
func (h *Handler) DeleteApplication(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	err := database.InTx(c.Request.Context(), h.Store.conn, func(q *db.Queries) error {
		app, err := q.LockApplicantApplication(c.Request.Context(), db.LockApplicantApplicationParams{ID: id, ApplicantID: actor.ID})
		if err != nil {
			return err
		}
		if app.Status != statusDraft {
			return newRuleError(http.StatusConflict, constants.ApplicationLocked, "Only a draft can be deleted")
		}
		return q.DeleteApplication(c.Request.Context(), id)
	})
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application deleted", "application_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Application deleted", nil)
}
