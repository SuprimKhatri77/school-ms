package academics

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// MakeAcademicYearCurrent makes one year the current one and clears the flag on
// the others, in one transaction so there is never a moment with two.
func (s *Store) MakeAcademicYearCurrent(ctx context.Context, id pgtype.UUID) (db.AcademicYear, error) {
	var year db.AcademicYear
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if _, err := q.GetAcademicYear(ctx, id); err != nil {
			return err
		}
		if err := q.ClearCurrentAcademicYear(ctx, id); err != nil {
			return err
		}
		var err error
		year, err = q.SetCurrentAcademicYear(ctx, id)
		return err
	})
	return year, err
}

// academicYear matches AcademicYearSchema in @repo/types.
type academicYear struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	StartsOn  string    `json:"starts_on"`
	EndsOn    string    `json:"ends_on"`
	IsCurrent bool      `json:"is_current"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func newAcademicYear(y db.AcademicYear) academicYear {
	return academicYear{
		ID:        utils.UUIDText(y.ID),
		Name:      y.Name,
		StartsOn:  utils.DateText(y.StartsOn),
		EndsOn:    utils.DateText(y.EndsOn),
		IsCurrent: y.IsCurrent,
		CreatedAt: y.CreatedAt.Time,
		UpdatedAt: y.UpdatedAt.Time,
	}
}

// academicYearListItem matches AcademicYearListItemSchema.
type academicYearListItem struct {
	academicYear
	TermCount int `json:"term_count"`
}

// academicYearDetail matches AcademicYearDetailSchema.
type academicYearDetail struct {
	academicYear
	Terms []academicTerm `json:"terms"`
}

// academicTerm matches AcademicTermSchema.
type academicTerm struct {
	ID             string    `json:"id"`
	AcademicYearID string    `json:"academic_year_id"`
	Name           string    `json:"name"`
	StartsOn       string    `json:"starts_on"`
	EndsOn         string    `json:"ends_on"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

func newAcademicTerm(t db.AcademicTerm) academicTerm {
	return academicTerm{
		ID:             utils.UUIDText(t.ID),
		AcademicYearID: utils.UUIDText(t.AcademicYearID),
		Name:           t.Name,
		StartsOn:       utils.DateText(t.StartsOn),
		EndsOn:         utils.DateText(t.EndsOn),
		CreatedAt:      t.CreatedAt.Time,
		UpdatedAt:      t.UpdatedAt.Time,
	}
}

// yearDetail loads the terms of year. It writes the error response and returns
// false when the query fails.
func (h *Handler) yearDetail(c *gin.Context, year db.AcademicYear) (academicYearDetail, bool) {
	rows, err := h.Store.ListAcademicTerms(c.Request.Context(), year.ID)
	if err != nil {
		writeError(c, err, "")
		return academicYearDetail{}, false
	}
	terms := make([]academicTerm, 0, len(rows))
	for _, row := range rows {
		terms = append(terms, newAcademicTerm(row))
	}
	return academicYearDetail{academicYear: newAcademicYear(year), Terms: terms}, true
}

// periodRequest is the body of creating or replacing a year or a term, which
// have the same fields.
type periodRequest struct {
	Name     string `json:"name" binding:"required,max=50"`
	StartsOn string `json:"starts_on" label:"Start date" binding:"required,date_format"`
	EndsOn   string `json:"ends_on" label:"End date" binding:"required,date_format"`
}

// dates parses the dates, answering 400 INVALID_DATES unless the end is after
// the start. The schema checks this too; checking first gives a clear answer
// without a failed statement.
func (r periodRequest) dates(c *gin.Context) (starts, ends pgtype.Date, ok bool) {
	starts, ends = utils.ToNullableDate(r.StartsOn), utils.ToNullableDate(r.EndsOn)
	if !ends.Time.After(starts.Time) {
		response.Error(c, http.StatusBadRequest, constants.InvalidDates, "The end date must be after the start date")
		return starts, ends, false
	}
	return starts, ends, true
}

func (h *Handler) ListAcademicYears(c *gin.Context) {
	rows, err := h.Store.ListAcademicYears(c.Request.Context())
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]academicYearListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, academicYearListItem{
			academicYear: newAcademicYear(db.AcademicYear{
				ID: row.ID, Name: row.Name, StartsOn: row.StartsOn, EndsOn: row.EndsOn,
				IsCurrent: row.IsCurrent, CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt,
			}),
			TermCount: int(row.TermCount),
		})
	}
	response.OK(c, http.StatusOK, "Academic years", items)
}

func (h *Handler) GetAcademicYear(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	year, err := h.Store.GetAcademicYear(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Academic year not found")
		return
	}
	detail, ok := h.yearDetail(c, year)
	if !ok {
		return
	}
	response.OK(c, http.StatusOK, "Academic year", detail)
}

func (h *Handler) CreateAcademicYear(c *gin.Context) {
	req, ok := validator.BindJSON[periodRequest](c)
	if !ok {
		return
	}
	starts, ends, ok := req.dates(c)
	if !ok {
		return
	}
	year, err := h.Store.CreateAcademicYear(c.Request.Context(), db.CreateAcademicYearParams{
		Name: req.Name, StartsOn: starts, EndsOn: ends,
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	rlog.Info(c, "academic year created", "academic_year_id", utils.UUIDText(year.ID))
	response.OK(c, http.StatusCreated, "Academic year created", academicYearDetail{
		academicYear: newAcademicYear(year), Terms: []academicTerm{},
	})
}

func (h *Handler) UpdateAcademicYear(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[periodRequest](c)
	if !ok {
		return
	}
	starts, ends, ok := req.dates(c)
	if !ok {
		return
	}
	year, err := h.Store.UpdateAcademicYear(c.Request.Context(), db.UpdateAcademicYearParams{
		ID: id, Name: req.Name, StartsOn: starts, EndsOn: ends,
	})
	if err != nil {
		writeError(c, err, "Academic year not found")
		return
	}
	detail, ok := h.yearDetail(c, year)
	if !ok {
		return
	}
	rlog.Info(c, "academic year updated", "academic_year_id", utils.UUIDText(year.ID))
	response.OK(c, http.StatusOK, "Academic year updated", detail)
}

// DeleteAcademicYear removes a year and its terms, unless sections use it.
func (h *Handler) DeleteAcademicYear(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	n, err := h.Store.DeleteAcademicYear(c.Request.Context(), id)
	if err != nil {
		writeDeleteError(c, err, "This academic year has sections or admission rounds; it can't be deleted")
		return
	}
	if n == 0 {
		writeNotFound(c, "Academic year not found")
		return
	}
	rlog.Info(c, "academic year deleted", "academic_year_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Academic year deleted", nil)
}

func (h *Handler) MakeAcademicYearCurrent(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	year, err := h.Store.MakeAcademicYearCurrent(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Academic year not found")
		return
	}
	detail, ok := h.yearDetail(c, year)
	if !ok {
		return
	}
	rlog.Info(c, "academic year made current", "academic_year_id", utils.UUIDText(year.ID))
	response.OK(c, http.StatusOK, "Academic year made current", detail)
}

func (h *Handler) CreateAcademicTerm(c *gin.Context) {
	yearID, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[periodRequest](c)
	if !ok {
		return
	}
	starts, ends, ok := req.dates(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	if _, err := h.Store.GetAcademicYear(ctx, yearID); err != nil {
		writeError(c, err, "Academic year not found")
		return
	}
	term, err := h.Store.CreateAcademicTerm(ctx, db.CreateAcademicTermParams{
		AcademicYearID: yearID, Name: req.Name, StartsOn: starts, EndsOn: ends,
	})
	if err != nil {
		writeError(c, err, "Academic year not found")
		return
	}
	rlog.Info(c, "academic term created", "academic_term_id", utils.UUIDText(term.ID))
	response.OK(c, http.StatusCreated, "Term created", newAcademicTerm(term))
}

func (h *Handler) UpdateAcademicTerm(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[periodRequest](c)
	if !ok {
		return
	}
	starts, ends, ok := req.dates(c)
	if !ok {
		return
	}
	term, err := h.Store.UpdateAcademicTerm(c.Request.Context(), db.UpdateAcademicTermParams{
		ID: id, Name: req.Name, StartsOn: starts, EndsOn: ends,
	})
	if err != nil {
		writeError(c, err, "Term not found")
		return
	}
	rlog.Info(c, "academic term updated", "academic_term_id", utils.UUIDText(term.ID))
	response.OK(c, http.StatusOK, "Term updated", newAcademicTerm(term))
}

// DeleteAcademicTerm removes a term no section uses.
func (h *Handler) DeleteAcademicTerm(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	n, err := h.Store.DeleteAcademicTerm(c.Request.Context(), id)
	if err != nil {
		writeDeleteError(c, err, "This term has sections or admission rounds; it can't be deleted")
		return
	}
	if n == 0 {
		writeNotFound(c, "Term not found")
		return
	}
	rlog.Info(c, "academic term deleted", "academic_term_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Term deleted", nil)
}
