package academics

import (
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// institution matches InstitutionSchema in @repo/types.
type institution struct {
	Name      string    `json:"name"`
	ShortName *string   `json:"short_name,omitempty"`
	Kind      string    `json:"kind"`
	Email     *string   `json:"email,omitempty"`
	Phone     *string   `json:"phone,omitempty"`
	Address   *string   `json:"address,omitempty"`
	Website   *string   `json:"website,omitempty"`
	LogoURL   *string   `json:"logo_url,omitempty"`
	Timezone  string    `json:"timezone"`
	Calendar  string    `json:"calendar"`
	Currency  string    `json:"currency"`
	UpdatedAt time.Time `json:"updated_at"`
}

func newInstitution(i db.Institution) institution {
	return institution{
		Name:      i.Name,
		ShortName: utils.TextPtr(i.ShortName),
		Kind:      i.Kind,
		Email:     utils.TextPtr(i.Email),
		Phone:     utils.TextPtr(i.Phone),
		Address:   utils.TextPtr(i.Address),
		Website:   utils.TextPtr(i.Website),
		LogoURL:   utils.TextPtr(i.LogoUrl),
		Timezone:  i.Timezone,
		Calendar:  i.Calendar,
		Currency:  i.Currency,
		UpdatedAt: i.UpdatedAt.Time,
	}
}

// GetInstitution serves both the public and the admin route: the settings are
// the same, and the website header needs the name before anyone signs in.
func (h *Handler) GetInstitution(c *gin.Context) {
	row, err := h.Store.GetInstitution(c.Request.Context())
	if errors.Is(err, pgx.ErrNoRows) {
		response.Error(c, http.StatusNotFound, constants.InstitutionNotConfigured, "The institution hasn't been set up yet")
		return
	}
	if err != nil {
		writeError(c, err, "")
		return
	}
	response.OK(c, http.StatusOK, "Institution", newInstitution(row))
}

type institutionRequest struct {
	Name      string  `json:"name" binding:"required,max=200"`
	ShortName *string `json:"short_name" label:"Short name" binding:"omitempty,max=50"`
	Kind      string  `json:"kind" binding:"required,oneof=school college university"`
	Email     *string `json:"email" binding:"omitempty,email,max=254"`
	Phone     *string `json:"phone" binding:"omitempty,max=30"`
	Address   *string `json:"address" binding:"omitempty,max=500"`
	Website   *string `json:"website" binding:"omitempty,max=500,https_url"`
	LogoURL   *string `json:"logo_url" label:"Logo URL" binding:"omitempty,max=500,image_url"`
	Timezone  string  `json:"timezone" binding:"required,max=64,iana_timezone"`
	Calendar  string  `json:"calendar" binding:"required,oneof=bs ad"`
	Currency  string  `json:"currency" binding:"required,iso4217"`
}

// UpdateInstitution saves the settings, creating them the first time.
func (h *Handler) UpdateInstitution(c *gin.Context) {
	req, ok := validator.BindJSON[institutionRequest](c)
	if !ok {
		return
	}
	// The schema only accepts lower-case emails.
	var email *string
	if req.Email != nil {
		normalized := utils.NormalizeEmail(*req.Email)
		email = &normalized
	}
	row, err := h.Store.UpsertInstitution(c.Request.Context(), db.UpsertInstitutionParams{
		Name:      req.Name,
		ShortName: utils.OptionalText(req.ShortName),
		Kind:      req.Kind,
		Email:     utils.OptionalText(email),
		Phone:     utils.OptionalText(req.Phone),
		Address:   utils.OptionalText(req.Address),
		Website:   utils.OptionalText(req.Website),
		LogoUrl:   utils.OptionalText(req.LogoURL),
		Timezone:  req.Timezone,
		Calendar:  req.Calendar,
		Currency:  req.Currency,
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	rlog.Info(c, "institution updated", "name", row.Name)
	response.OK(c, http.StatusOK, "Institution updated", newInstitution(row))
}
