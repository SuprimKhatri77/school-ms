package admissions

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

type publicName struct {
	Name string `json:"name"`
}

// publicRound matches PublicAdmissionRoundSchema in @repo/types. It names the
// level, program, year and term but exposes none of their IDs, nor counts or
// who made the round.
type publicRound struct {
	ID          string      `json:"id"`
	Title       string      `json:"title"`
	Description *string     `json:"description"`
	Program     publicName  `json:"program"`
	Level       publicName  `json:"level"`
	Year        publicName  `json:"year"`
	Term        *publicName `json:"term"`
	OpensOn     string      `json:"opens_on"`
	ClosesOn    string      `json:"closes_on"`
	Seats       *int32      `json:"seats"`
	State       string      `json:"state"`
}

type publicField struct {
	ID       string   `json:"id"`
	Label    string   `json:"label"`
	Help     *string  `json:"help"`
	Kind     string   `json:"kind"`
	Options  []string `json:"options"`
	Required bool     `json:"required"`
}

type publicDocument struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Help     *string `json:"help"`
	Required bool    `json:"required"`
}

// publicRoundDetail matches PublicAdmissionRoundDetailSchema in @repo/types.
type publicRoundDetail struct {
	publicRound
	Fields    []publicField    `json:"fields"`
	Documents []publicDocument `json:"documents"`
}

func newPublicRound(r db.GetPublicAdmissionRoundRow, today pgtype.Date) publicRound {
	var term *publicName
	if r.AcademicTermName.Valid {
		term = &publicName{Name: r.AcademicTermName.String}
	}
	// Only published rounds that haven't closed get here, so the state is
	// upcoming or open.
	state := stateOpen
	if today.Time.Before(r.OpensOn.Time) {
		state = stateUpcoming
	}
	return publicRound{
		ID:          utils.UUIDText(r.ID),
		Title:       r.Title,
		Description: utils.TextPtr(r.Description),
		Program:     publicName{Name: r.ProgramName},
		Level:       publicName{Name: r.LevelName},
		Year:        publicName{Name: r.AcademicYearName},
		Term:        term,
		OpensOn:     utils.DateText(r.OpensOn),
		ClosesOn:    utils.DateText(r.ClosesOn),
		Seats:       utils.Int4Ptr(r.Seats),
		State:       state,
	}
}

// ListPublicRounds returns the published rounds that haven't closed, soonest
// opening first. It isn't paginated: it stops at 100 rounds, far more than a
// school has open at once.
func (h *Handler) ListPublicRounds(c *gin.Context) {
	ctx := c.Request.Context()
	today, err := h.Store.InstitutionToday(ctx)
	if err != nil {
		writeError(c, err, "")
		return
	}
	rows, err := h.Store.ListPublicAdmissionRounds(ctx, today)
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]publicRound, 0, len(rows))
	for _, row := range rows {
		// The two queries select the same columns.
		items = append(items, newPublicRound(db.GetPublicAdmissionRoundRow(row), today))
	}
	response.OK(c, http.StatusOK, "Admission rounds", items)
}

// GetPublicRound returns one published round that hasn't closed, with the form
// to apply through it. Drafts and closed rounds are not found.
func (h *Handler) GetPublicRound(c *gin.Context) {
	ctx := c.Request.Context()
	id, ok := pathID(c)
	if !ok {
		return
	}
	today, err := h.Store.InstitutionToday(ctx)
	if err != nil {
		writeError(c, err, "")
		return
	}
	row, err := h.Store.GetPublicAdmissionRound(ctx, db.GetPublicAdmissionRoundParams{ID: id, Today: today})
	if err != nil {
		writeError(c, err, "Admission round not found")
		return
	}
	fields, err := h.Store.ListRoundFields(ctx, id)
	if err != nil {
		writeError(c, err, "")
		return
	}
	documents, err := h.Store.ListRoundDocuments(ctx, id)
	if err != nil {
		writeError(c, err, "")
		return
	}

	detail := publicRoundDetail{
		publicRound: newPublicRound(row, today),
		Fields:      make([]publicField, 0, len(fields)),
		Documents:   make([]publicDocument, 0, len(documents)),
	}
	for _, f := range newRoundFields(fields) {
		detail.Fields = append(detail.Fields, publicField{
			ID: f.ID, Label: f.Label, Help: f.Help, Kind: f.Kind, Options: f.Options, Required: f.Required,
		})
	}
	for _, d := range newRoundDocuments(documents) {
		detail.Documents = append(detail.Documents, publicDocument{ID: d.ID, Name: d.Name, Help: d.Help, Required: d.Required})
	}
	response.OK(c, http.StatusOK, "Admission round", detail)
}
