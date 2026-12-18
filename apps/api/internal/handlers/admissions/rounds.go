package admissions

import (
	"context"
	"fmt"
	"net/http"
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

// Round states. A round is a draft until published, then upcoming, open and
// closed by its dates. Public endpoints only show upcoming and open rounds.
const (
	stateDraft    = "draft"
	stateUpcoming = "upcoming"
	stateOpen     = "open"
	stateClosed   = "closed"
)

// roundState is the one place a round's state is worked out. today is the
// institution's today (see Store.InstitutionToday); both ends of the period
// are inclusive.
func roundState(publishedAt pgtype.Timestamptz, opensOn, closesOn, today pgtype.Date) string {
	switch {
	case !publishedAt.Valid:
		return stateDraft
	case today.Time.Before(opensOn.Time):
		return stateUpcoming
	case today.Time.After(closesOn.Time):
		return stateClosed
	default:
		return stateOpen
	}
}

type ref struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type roundCounts struct {
	// Applied counts applications that were submitted and not withdrawn.
	Applied  int32 `json:"applied"`
	Accepted int32 `json:"accepted"`
}

// roundSummary matches AdmissionRoundSchema in @repo/types.
type roundSummary struct {
	ID          string      `json:"id"`
	Title       string      `json:"title"`
	Program     ref         `json:"program"`
	Level       ref         `json:"level"`
	Year        ref         `json:"year"`
	Term        *ref        `json:"term"`
	OpensOn     string      `json:"opens_on"`
	ClosesOn    string      `json:"closes_on"`
	Seats       *int32      `json:"seats"`
	PublishedAt *time.Time  `json:"published_at"`
	State       string      `json:"state"`
	Counts      roundCounts `json:"counts"`
}

type statusCounts struct {
	Draft       int32 `json:"draft"`
	Submitted   int32 `json:"submitted"`
	Shortlisted int32 `json:"shortlisted"`
	Waitlisted  int32 `json:"waitlisted"`
	Accepted    int32 `json:"accepted"`
	Rejected    int32 `json:"rejected"`
	Withdrawn   int32 `json:"withdrawn"`
}

type roundField struct {
	ID       string   `json:"id"`
	Position int16    `json:"position"`
	Label    string   `json:"label"`
	Help     *string  `json:"help"`
	Kind     string   `json:"kind"`
	Options  []string `json:"options"`
	Required bool     `json:"required"`
}

type roundDocument struct {
	ID       string  `json:"id"`
	Position int16   `json:"position"`
	Name     string  `json:"name"`
	Help     *string `json:"help"`
	Required bool    `json:"required"`
}

// roundDetail matches AdmissionRoundDetailSchema in @repo/types.
type roundDetail struct {
	roundSummary
	Description     *string         `json:"description"`
	CreatedAt       time.Time       `json:"created_at"`
	Fields          []roundField    `json:"fields"`
	Documents       []roundDocument `json:"documents"`
	StatusCounts    statusCounts    `json:"status_counts"`
	HasApplications bool            `json:"has_applications"`
	FormLocked      bool            `json:"form_locked"`
}

func optionalTerm(id pgtype.UUID, name pgtype.Text) *ref {
	if !id.Valid {
		return nil
	}
	return &ref{ID: utils.UUIDText(id), Name: name.String}
}

func newRoundSummary(r db.GetAdmissionRoundViewRow, today pgtype.Date) roundSummary {
	var publishedAt *time.Time
	if r.PublishedAt.Valid {
		publishedAt = &r.PublishedAt.Time
	}
	return roundSummary{
		ID:          utils.UUIDText(r.ID),
		Title:       r.Title,
		Program:     ref{ID: utils.UUIDText(r.ProgramID), Name: r.ProgramName},
		Level:       ref{ID: utils.UUIDText(r.ProgramLevelID), Name: r.LevelName},
		Year:        ref{ID: utils.UUIDText(r.AcademicYearID), Name: r.AcademicYearName},
		Term:        optionalTerm(r.AcademicTermID, r.AcademicTermName),
		OpensOn:     utils.DateText(r.OpensOn),
		ClosesOn:    utils.DateText(r.ClosesOn),
		Seats:       utils.Int4Ptr(r.Seats),
		PublishedAt: publishedAt,
		State:       roundState(r.PublishedAt, r.OpensOn, r.ClosesOn, today),
		Counts: roundCounts{
			Applied:  r.SubmittedCount + r.ShortlistedCount + r.WaitlistedCount + r.AcceptedCount + r.RejectedCount,
			Accepted: r.AcceptedCount,
		},
	}
}

func newStatusCounts(r db.GetAdmissionRoundViewRow) statusCounts {
	return statusCounts{
		Draft:       r.DraftCount,
		Submitted:   r.SubmittedCount,
		Shortlisted: r.ShortlistedCount,
		Waitlisted:  r.WaitlistedCount,
		Accepted:    r.AcceptedCount,
		Rejected:    r.RejectedCount,
		Withdrawn:   r.WithdrawnCount,
	}
}

func newRoundFields(rows []db.ListRoundFieldsRow) []roundField {
	out := make([]roundField, 0, len(rows))
	for _, f := range rows {
		options := f.Options
		if options == nil {
			options = []string{}
		}
		out = append(out, roundField{
			ID:       utils.UUIDText(f.ID),
			Position: f.Position,
			Label:    f.Label,
			Help:     utils.TextPtr(f.Help),
			Kind:     f.Kind,
			Options:  options,
			Required: f.Required,
		})
	}
	return out
}

func newRoundDocuments(rows []db.ListRoundDocumentsRow) []roundDocument {
	out := make([]roundDocument, 0, len(rows))
	for _, d := range rows {
		out = append(out, roundDocument{
			ID:       utils.UUIDText(d.ID),
			Position: d.Position,
			Name:     d.Name,
			Help:     utils.TextPtr(d.Help),
			Required: d.Required,
		})
	}
	return out
}

// roundDetail loads one round with its form and application counts.
// pgx.ErrNoRows means there is no such round.
func (s *Store) roundDetail(ctx context.Context, id pgtype.UUID) (roundDetail, error) {
	row, err := s.GetAdmissionRoundView(ctx, id)
	if err != nil {
		return roundDetail{}, err
	}
	today, err := s.InstitutionToday(ctx)
	if err != nil {
		return roundDetail{}, err
	}
	fields, err := s.ListRoundFields(ctx, id)
	if err != nil {
		return roundDetail{}, err
	}
	documents, err := s.ListRoundDocuments(ctx, id)
	if err != nil {
		return roundDetail{}, err
	}
	counts := newStatusCounts(row)
	return roundDetail{
		roundSummary:    newRoundSummary(row, today),
		Description:     utils.TextPtr(row.Description),
		CreatedAt:       row.CreatedAt.Time,
		Fields:          newRoundFields(fields),
		Documents:       newRoundDocuments(documents),
		StatusCounts:    counts,
		HasApplications: counts.total() > 0,
		FormLocked:      counts.total()-counts.Draft > 0,
	}, nil
}

// total is the number of applications of any status.
func (c statusCounts) total() int32 {
	return c.Draft + c.Submitted + c.Shortlisted + c.Waitlisted + c.Accepted + c.Rejected + c.Withdrawn
}

type listRoundsQuery struct {
	validator.PageQuery
	YearID string `form:"year_id" label:"Academic year" binding:"omitempty,uuid"`
}

// ListRounds returns a page of rounds, newest opening date first, then by
// title. The academic year filter is optional.
func (h *Handler) ListRounds(c *gin.Context) {
	ctx := c.Request.Context()

	query, ok := validator.BindQuery[listRoundsQuery](c)
	if !ok {
		return
	}
	page, limit, offset := query.Normalized()
	year := utils.ToNullableUUID(query.YearID)

	rows, err := h.Store.ListAdmissionRounds(ctx, db.ListAdmissionRoundsParams{
		AcademicYearID: year,
		Limit:          pgtype.Int4{Int32: int32(limit), Valid: true},
		Offset:         pgtype.Int4{Int32: int32(offset), Valid: true},
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	total, err := h.Store.CountAdmissionRounds(ctx, year)
	if err != nil {
		writeError(c, err, "")
		return
	}
	today, err := h.Store.InstitutionToday(ctx)
	if err != nil {
		writeError(c, err, "")
		return
	}

	items := make([]roundSummary, 0, len(rows))
	for _, row := range rows {
		// The two queries select the same columns.
		items = append(items, newRoundSummary(db.GetAdmissionRoundViewRow(row), today))
	}
	c.JSON(http.StatusOK, response.Body{
		Success: true,
		Message: "Admission rounds",
		Data:    items,
		Meta:    response.NewPaginationMeta(int(total), page, limit),
	})
}

// GetRound returns a round with its form and application counts.
func (h *Handler) GetRound(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	h.respondRound(c, id, http.StatusOK, "Admission round")
}

type roundRequest struct {
	ProgramLevelID string  `json:"program_level_id" label:"Level" binding:"required,uuid"`
	AcademicYearID string  `json:"academic_year_id" label:"Academic year" binding:"required,uuid"`
	AcademicTermID *string `json:"academic_term_id" label:"Term" binding:"omitempty,uuid"`
	Title          string  `json:"title" label:"Title" binding:"required,max=120"`
	Description    *string `json:"description" label:"Description" binding:"omitempty,max=4000"`
	OpensOn        string  `json:"opens_on" label:"Opening date" binding:"required,date_format"`
	ClosesOn       string  `json:"closes_on" label:"Closing date" binding:"required,date_format"`
	Seats          *int32  `json:"seats" label:"Seats" binding:"omitempty,gte=1,lte=10000"`
}

// dates checks the period and answers 400 when it ends before it starts. Both
// dates are valid YYYY-MM-DD by now, so comparing the text compares the days.
func (r *roundRequest) datesOK(c *gin.Context) bool {
	if r.ClosesOn < r.OpensOn {
		response.Error(c, http.StatusBadRequest, constants.InvalidDates, "The closing date can't be before the opening date")
		return false
	}
	return true
}

// writeRoundError is writeError, with the term rule worded for the case that
// broke it: a term sent for a yearly program, or none for a term-based one.
func writeRoundError(c *gin.Context, err error, req *roundRequest) {
	if database.ViolatedConstraint(err) == "admission_rounds_term_matches_program" {
		message := "This program advances by term, so choose a term"
		if req.AcademicTermID != nil {
			message = "This program is yearly, so leave the term out"
		}
		response.Error(c, http.StatusBadRequest, constants.TermMismatch, message)
		return
	}
	writeError(c, err, "Admission round not found")
}

// CreateRound adds a draft round, made by the caller.
func (h *Handler) CreateRound(c *gin.Context) {
	req, ok := validator.BindJSON[roundRequest](c)
	if !ok || !req.datesOK(c) {
		return
	}
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, err := h.Store.CreateAdmissionRound(c.Request.Context(), db.CreateAdmissionRoundParams{
		ProgramLevelID: utils.ToNullableUUID(req.ProgramLevelID),
		AcademicYearID: utils.ToNullableUUID(req.AcademicYearID),
		AcademicTermID: utils.PtrToNullableUUID(req.AcademicTermID),
		Title:          req.Title,
		Description:    utils.OptionalText(req.Description),
		OpensOn:        utils.ToNullableDate(req.OpensOn),
		ClosesOn:       utils.ToNullableDate(req.ClosesOn),
		Seats:          utils.PtrToNullableInt4(req.Seats),
		CreatedBy:      actor.ID,
	})
	if err != nil {
		writeRoundError(c, err, req)
		return
	}
	rlog.Info(c, "admission round created", "round_id", utils.UUIDText(id))
	h.respondRound(c, id, http.StatusCreated, "Admission round created")
}

// UpdateRound replaces a round's details. Once people have applied, its level,
// year and term stay as they are, since the applications belong to them.
func (h *Handler) UpdateRound(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[roundRequest](c)
	if !ok || !req.datesOK(c) {
		return
	}
	err := h.Store.UpdateRoundChecked(c.Request.Context(), db.UpdateAdmissionRoundParams{
		ID:             id,
		ProgramLevelID: utils.ToNullableUUID(req.ProgramLevelID),
		AcademicYearID: utils.ToNullableUUID(req.AcademicYearID),
		AcademicTermID: utils.PtrToNullableUUID(req.AcademicTermID),
		Title:          req.Title,
		Description:    utils.OptionalText(req.Description),
		OpensOn:        utils.ToNullableDate(req.OpensOn),
		ClosesOn:       utils.ToNullableDate(req.ClosesOn),
		Seats:          utils.PtrToNullableInt4(req.Seats),
	})
	if err != nil {
		writeRoundError(c, err, req)
		return
	}
	rlog.Info(c, "admission round updated", "round_id", utils.UUIDText(id))
	h.respondRound(c, id, http.StatusOK, "Admission round updated")
}

// UpdateRoundChecked updates a round unless it has applications and the change
// moves it to another level, year or term, or the seats would be fewer than
// the applicants accepted. The round is locked, so an
// application can't be created between the check and the update.
func (s *Store) UpdateRoundChecked(ctx context.Context, params db.UpdateAdmissionRoundParams) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		current, err := q.GetAdmissionRoundForUpdate(ctx, params.ID)
		if err != nil {
			return err
		}
		moved := current.ProgramLevelID != params.ProgramLevelID ||
			current.AcademicYearID != params.AcademicYearID ||
			current.AcademicTermID != params.AcademicTermID
		if moved {
			counts, err := q.CountRoundApplications(ctx, params.ID)
			if err != nil {
				return err
			}
			if counts.Total > 0 {
				return newRuleError(http.StatusConflict, constants.RoundPeriodLocked,
					"People have applied to this round, so its level, year and term can't change")
			}
		}
		// Accepting locks the round too (see Store.accept), so the count holds.
		if params.Seats.Valid && (!current.Seats.Valid || params.Seats.Int32 < current.Seats.Int32) {
			accepted, err := q.CountAcceptedApplications(ctx, params.ID)
			if err != nil {
				return err
			}
			if params.Seats.Int32 < accepted {
				return &fieldErrors{
					message: "Seats can't be fewer than the applicants already accepted",
					errs: formErrors{{
						Code: constants.SeatsTaken, Field: "seats",
						Message: fmt.Sprintf("%d applicants are accepted already, so the round needs at least %d seats", accepted, accepted),
					}},
				}
			}
		}
		return q.UpdateAdmissionRound(ctx, params)
	})
}

// DeleteRound removes a round that nobody has applied to, with its form.
func (h *Handler) DeleteRound(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	if err := h.Store.DeleteRoundChecked(c.Request.Context(), id); err != nil {
		writeError(c, err, "Admission round not found")
		return
	}
	rlog.Info(c, "admission round deleted", "round_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Admission round deleted", nil)
}

// DeleteRoundChecked deletes the round unless it has applications of any
// status. The foreign key from applications backs this up if one is created
// meanwhile. pgx.ErrNoRows means there is no such round.
func (s *Store) DeleteRoundChecked(ctx context.Context, id pgtype.UUID) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if _, err := q.GetAdmissionRoundForUpdate(ctx, id); err != nil {
			return err
		}
		counts, err := q.CountRoundApplications(ctx, id)
		if err != nil {
			return err
		}
		if counts.Total > 0 {
			return newRuleError(http.StatusConflict, constants.InUse, "People have applied to this round; it can't be deleted")
		}
		_, err = q.DeleteAdmissionRound(ctx, id)
		return err
	})
}

// PublishRound makes the round public from now on. Publishing a published
// round changes nothing.
func (h *Handler) PublishRound(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	if err := h.Store.SetRoundPublished(c.Request.Context(), id, true); err != nil {
		writeError(c, err, "Admission round not found")
		return
	}
	rlog.Info(c, "admission round published", "round_id", utils.UUIDText(id))
	h.respondRound(c, id, http.StatusOK, "Admission round published")
}

// UnpublishRound hides a round again, unless people have applied to it: they
// would lose sight of the round they applied to.
func (h *Handler) UnpublishRound(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	if err := h.Store.SetRoundPublished(c.Request.Context(), id, false); err != nil {
		writeError(c, err, "Admission round not found")
		return
	}
	rlog.Info(c, "admission round unpublished", "round_id", utils.UUIDText(id))
	h.respondRound(c, id, http.StatusOK, "Admission round unpublished")
}

// SetRoundPublished publishes or unpublishes the round. The round is locked,
// so an application can't appear between the check and the update.
// pgx.ErrNoRows means there is no such round.
func (s *Store) SetRoundPublished(ctx context.Context, id pgtype.UUID, published bool) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if _, err := q.GetAdmissionRoundForUpdate(ctx, id); err != nil {
			return err
		}
		if published {
			return q.PublishAdmissionRound(ctx, id)
		}
		counts, err := q.CountRoundApplications(ctx, id)
		if err != nil {
			return err
		}
		if counts.Total > 0 {
			return newRuleError(http.StatusConflict, constants.InUse, "People have applied to this round, so it stays published")
		}
		return q.UnpublishAdmissionRound(ctx, id)
	})
}

// respondRound answers a successful write with the round as it now is.
func (h *Handler) respondRound(c *gin.Context, id pgtype.UUID, status int, message string) {
	detail, err := h.Store.roundDetail(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Admission round not found")
		return
	}
	response.OK(c, status, message, detail)
}
