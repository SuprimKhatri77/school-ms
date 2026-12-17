package academics

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// subject matches SubjectSchema in @repo/types.
type subject struct {
	ID          string    `json:"id"`
	Code        string    `json:"code"`
	Name        string    `json:"name"`
	Description *string   `json:"description,omitempty"`
	CreditHours *float64  `json:"credit_hours,omitempty"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

func newSubject(s db.Subject) subject {
	return subject{
		ID:          utils.UUIDText(s.ID),
		Code:        s.Code,
		Name:        s.Name,
		Description: utils.TextPtr(s.Description),
		CreditHours: utils.NumericPtr(s.CreditHours),
		IsActive:    s.IsActive,
		CreatedAt:   s.CreatedAt.Time,
		UpdatedAt:   s.UpdatedAt.Time,
	}
}

type listSubjectsQuery struct {
	validator.PageQuery
	Q        string `form:"q" binding:"omitempty,max=100"`
	IsActive *bool  `form:"is_active"`
}

// ListSubjects returns a page of subjects ordered by code, optionally searched
// by code or name.
func (h *Handler) ListSubjects(c *gin.Context) {
	ctx := c.Request.Context()

	query, ok := validator.BindQuery[listSubjectsQuery](c)
	if !ok {
		return
	}
	page, limit, offset := query.Normalized()
	q := pgtype.Text{String: utils.EscapeLike(query.Q), Valid: query.Q != ""}
	isActive := utils.ToNullableBool(query.IsActive)

	rows, err := h.Store.ListSubjects(ctx, db.ListSubjectsParams{
		Q:        q,
		IsActive: isActive,
		Limit:    pgtype.Int4{Int32: int32(limit), Valid: true},
		Offset:   pgtype.Int4{Int32: int32(offset), Valid: true},
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	total, err := h.Store.CountSubjects(ctx, db.CountSubjectsParams{Q: q, IsActive: isActive})
	if err != nil {
		writeError(c, err, "")
		return
	}

	items := make([]subject, 0, len(rows))
	for _, row := range rows {
		items = append(items, newSubject(row))
	}
	c.JSON(http.StatusOK, response.Body{
		Success: true,
		Message: "Subjects",
		Data:    items,
		Meta:    response.NewPaginationMeta(int(total), page, limit),
	})
}

func (h *Handler) GetSubject(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	row, err := h.Store.GetSubject(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Subject not found")
		return
	}
	response.OK(c, http.StatusOK, "Subject", newSubject(row))
}

// subjectRequest is the body of both create and update: an update replaces
// every field.
type subjectRequest struct {
	Code        string   `json:"code" binding:"required,short_code"`
	Name        string   `json:"name" binding:"required,max=120"`
	Description *string  `json:"description" binding:"omitempty,max=2000"`
	CreditHours *float64 `json:"credit_hours" label:"Credit hours" binding:"omitempty,gte=0.1,lte=999"`
	IsActive    *bool    `json:"is_active" label:"Active"`
}

// active defaults is_active to true when the client leaves it out.
func (r subjectRequest) active() bool {
	return r.IsActive == nil || *r.IsActive
}

func (h *Handler) CreateSubject(c *gin.Context) {
	req, ok := validator.BindJSON[subjectRequest](c)
	if !ok {
		return
	}
	row, err := h.Store.CreateSubject(c.Request.Context(), db.CreateSubjectParams{
		Code:        strings.ToUpper(req.Code),
		Name:        req.Name,
		Description: utils.OptionalText(req.Description),
		CreditHours: utils.PtrToNullableNumeric(req.CreditHours),
		IsActive:    req.active(),
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	rlog.Info(c, "subject created", "subject_id", utils.UUIDText(row.ID), "code", row.Code)
	response.OK(c, http.StatusCreated, "Subject created", newSubject(row))
}

func (h *Handler) UpdateSubject(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[subjectRequest](c)
	if !ok {
		return
	}
	row, err := h.Store.UpdateSubject(c.Request.Context(), db.UpdateSubjectParams{
		ID:          id,
		Code:        strings.ToUpper(req.Code),
		Name:        req.Name,
		Description: utils.OptionalText(req.Description),
		CreditHours: utils.PtrToNullableNumeric(req.CreditHours),
		IsActive:    req.active(),
	})
	if err != nil {
		writeError(c, err, "Subject not found")
		return
	}
	rlog.Info(c, "subject updated", "subject_id", utils.UUIDText(row.ID))
	response.OK(c, http.StatusOK, "Subject updated", newSubject(row))
}

// DeleteSubject removes a subject no curriculum or course uses. Retire a used
// one by setting is_active to false instead.
func (h *Handler) DeleteSubject(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	n, err := h.Store.DeleteSubject(c.Request.Context(), id)
	if err != nil {
		writeDeleteError(c, err, "This subject is used by a curriculum or course; mark it inactive instead")
		return
	}
	if n == 0 {
		writeNotFound(c, "Subject not found")
		return
	}
	rlog.Info(c, "subject deleted", "subject_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Subject deleted", nil)
}
