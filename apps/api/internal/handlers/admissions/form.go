package admissions

import (
	"context"
	"fmt"
	"net/http"
	"strings"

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

const kindChoice = "choice"

type formFieldItem struct {
	ID       *string  `json:"id" label:"Question" binding:"omitempty,uuid"`
	Label    string   `json:"label" label:"Label" binding:"required,max=120"`
	Help     *string  `json:"help" label:"Help text" binding:"omitempty,max=300"`
	Kind     string   `json:"kind" label:"Type" binding:"required,oneof=text long_text number date choice yes_no"`
	Options  []string `json:"options" label:"Choices" binding:"omitempty,max=30,dive,required,max=80"`
	Required bool     `json:"required" label:"Required"`
}

type formDocumentItem struct {
	ID       *string `json:"id" label:"Document" binding:"omitempty,uuid"`
	Name     string  `json:"name" label:"Name" binding:"required,max=120"`
	Help     *string `json:"help" label:"Help text" binding:"omitempty,max=300"`
	Required bool    `json:"required" label:"Required"`
}

type setFormRequest struct {
	Fields    []formFieldItem    `json:"fields" label:"Questions" binding:"required,max=30,dive"`
	Documents []formDocumentItem `json:"documents" label:"Documents" binding:"required,max=15,dive"`
}

// formErrors collects what is wrong with a form as field errors, paths indexed
// like fields[2].options, so the client can mark the offending row.
type formErrors []response.FieldError

func (e *formErrors) add(field, message string) {
	*e = append(*e, response.FieldError{Code: constants.ValidationFailed, Field: field, Message: message})
}

// check applies the rules a struct tag can't: choices go with the choice type
// alone and are unique, and labels and names are unique within the form. All
// comparisons ignore case.
func (r *setFormRequest) check() formErrors {
	var errs formErrors

	labels := make(map[string]bool, len(r.Fields))
	for i, f := range r.Fields {
		path := fmt.Sprintf("fields[%d]", i)
		if key := strings.ToLower(f.Label); labels[key] {
			errs.add(path+".label", "Two questions can't have the same label")
		} else {
			labels[key] = true
		}

		if f.Kind != kindChoice {
			if len(f.Options) > 0 {
				errs.add(path+".options", "Only a choice question has choices")
			}
			continue
		}
		if len(f.Options) == 0 {
			errs.add(path+".options", "A choice question needs at least 1 choice")
			continue
		}
		seen := make(map[string]bool, len(f.Options))
		for _, option := range f.Options {
			key := strings.ToLower(option)
			if seen[key] {
				errs.add(path+".options", "A question can't list the same choice twice")
				break
			}
			seen[key] = true
		}
	}

	names := make(map[string]bool, len(r.Documents))
	for i, d := range r.Documents {
		if key := strings.ToLower(d.Name); names[key] {
			errs.add(fmt.Sprintf("documents[%d].name", i), "Two documents can't have the same name")
		} else {
			names[key] = true
		}
	}
	return errs
}

// SetRoundForm replaces the round's questions and documents. Items with an id
// are edited in place, so answers and uploads stay attached; items without one
// are added; those left out are removed. The order of the lists is the order
// of the form.
func (h *Handler) SetRoundForm(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[setFormRequest](c)
	if !ok {
		return
	}
	if errs := req.check(); len(errs) > 0 {
		c.JSON(http.StatusBadRequest, response.Body{
			Success: false,
			Message: "Invalid request body",
			Code:    constants.ValidationFailed,
			Errors:  errs,
		})
		return
	}
	if err := h.Store.SetRoundForm(c.Request.Context(), id, req); err != nil {
		writeError(c, err, "Admission round not found")
		return
	}
	rlog.Info(c, "admission round form set", "round_id", utils.UUIDText(id),
		"fields", len(req.Fields), "documents", len(req.Documents))
	h.respondRound(c, id, http.StatusOK, "Form updated")
}

// SetRoundForm applies the form with the round locked, refusing once anyone
// has submitted an application: their answers were given to this form.
// Drafts don't count; they have only been started.
func (s *Store) SetRoundForm(ctx context.Context, roundID pgtype.UUID, req *setFormRequest) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if _, err := q.GetAdmissionRoundForUpdate(ctx, roundID); err != nil {
			return err
		}
		counts, err := q.CountRoundApplications(ctx, roundID)
		if err != nil {
			return err
		}
		if counts.BeyondDraft > 0 {
			return newRuleError(http.StatusConflict, constants.FormLocked, "Someone has applied, so the form can't change any more")
		}
		if err := setFields(ctx, q, roundID, req.Fields); err != nil {
			return err
		}
		return setDocuments(ctx, q, roundID, req.Documents)
	})
}

// itemIDs reads the ids of the items that have one, checking that each belongs
// to the round (owned) and is listed once.
func itemIDs(ids []*string, owned map[pgtype.UUID]bool, noun string) ([]pgtype.UUID, error) {
	keep := make([]pgtype.UUID, 0, len(ids))
	listed := make(map[pgtype.UUID]bool, len(ids))
	for _, raw := range ids {
		if raw == nil {
			continue
		}
		id := utils.ToNullableUUID(*raw)
		if !owned[id] {
			return nil, newRuleError(http.StatusBadRequest, constants.InvalidReference, "A "+noun+" doesn't belong to this round")
		}
		if listed[id] {
			return nil, newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A "+noun+" is listed twice")
		}
		listed[id] = true
		keep = append(keep, id)
	}
	return keep, nil
}

func setFields(ctx context.Context, q *db.Queries, roundID pgtype.UUID, items []formFieldItem) error {
	existing, err := q.ListRoundFields(ctx, roundID)
	if err != nil {
		return err
	}
	owned := make(map[pgtype.UUID]bool, len(existing))
	for _, f := range existing {
		owned[f.ID] = true
	}
	ids := make([]*string, len(items))
	for i, item := range items {
		ids[i] = item.ID
	}
	keep, err := itemIDs(ids, owned, "question")
	if err != nil {
		return err
	}
	if err := q.DeleteRoundFieldsExcept(ctx, db.DeleteRoundFieldsExceptParams{RoundID: roundID, KeepIds: keep}); err != nil {
		return err
	}
	for i, item := range items {
		options := item.Options
		if options == nil {
			options = []string{}
		}
		position := int16(i + 1)
		if item.ID == nil {
			err = q.InsertRoundField(ctx, db.InsertRoundFieldParams{
				RoundID: roundID, Position: position, Label: item.Label, Help: utils.OptionalText(item.Help),
				Kind: item.Kind, Options: options, Required: item.Required,
			})
		} else {
			_, err = q.UpdateRoundField(ctx, db.UpdateRoundFieldParams{
				ID: utils.ToNullableUUID(*item.ID), RoundID: roundID, Position: position, Label: item.Label,
				Help: utils.OptionalText(item.Help), Kind: item.Kind, Options: options, Required: item.Required,
			})
		}
		if err != nil {
			return err
		}
	}
	return nil
}

func setDocuments(ctx context.Context, q *db.Queries, roundID pgtype.UUID, items []formDocumentItem) error {
	existing, err := q.ListRoundDocuments(ctx, roundID)
	if err != nil {
		return err
	}
	owned := make(map[pgtype.UUID]bool, len(existing))
	for _, d := range existing {
		owned[d.ID] = true
	}
	ids := make([]*string, len(items))
	for i, item := range items {
		ids[i] = item.ID
	}
	keep, err := itemIDs(ids, owned, "document")
	if err != nil {
		return err
	}
	if err := q.DeleteRoundDocumentsExcept(ctx, db.DeleteRoundDocumentsExceptParams{RoundID: roundID, KeepIds: keep}); err != nil {
		return err
	}
	for i, item := range items {
		position := int16(i + 1)
		if item.ID == nil {
			err = q.InsertRoundDocument(ctx, db.InsertRoundDocumentParams{
				RoundID: roundID, Position: position, Name: item.Name, Help: utils.OptionalText(item.Help), Required: item.Required,
			})
		} else {
			_, err = q.UpdateRoundDocument(ctx, db.UpdateRoundDocumentParams{
				ID: utils.ToNullableUUID(*item.ID), RoundID: roundID, Position: position, Name: item.Name,
				Help: utils.OptionalText(item.Help), Required: item.Required,
			})
		}
		if err != nil {
			return err
		}
	}
	return nil
}
