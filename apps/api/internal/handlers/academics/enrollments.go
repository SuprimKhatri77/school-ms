package academics

import (
	"context"
	"net/http"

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

const enrollmentActive = "active"

// enrollment matches EnrollmentSchema in @repo/types.
type enrollment struct {
	ID           string  `json:"id"`
	SectionID    string  `json:"section_id"`
	StudentID    string  `json:"student_id"`
	StudentName  string  `json:"student_name"`
	StudentEmail string  `json:"student_email"`
	Status       string  `json:"status"`
	RollNumber   *string `json:"roll_number,omitempty"`
	EnrolledOn   string  `json:"enrolled_on"`
	EndedOn      *string `json:"ended_on,omitempty"`
}

func newEnrollment(r db.GetEnrollmentViewRow) enrollment {
	return enrollment{
		ID:           utils.UUIDText(r.ID),
		SectionID:    utils.UUIDText(r.SectionID),
		StudentID:    utils.UUIDText(r.StudentID),
		StudentName:  r.StudentName,
		StudentEmail: r.StudentEmail,
		Status:       r.Status,
		RollNumber:   utils.TextPtr(r.RollNumber),
		EnrolledOn:   utils.DateText(r.EnrolledOn),
		EndedOn:      utils.DatePtr(r.EndedOn),
	}
}

type listEnrollmentsQuery struct {
	Status string `form:"status" binding:"omitempty,oneof=active completed withdrawn transferred"`
}

// ListSectionEnrollments returns a section's students, active ones first, by
// roll number then name.
func (h *Handler) ListSectionEnrollments(c *gin.Context) {
	ctx := c.Request.Context()

	sectionID, ok := pathID(c)
	if !ok {
		return
	}
	query, ok := validator.BindQuery[listEnrollmentsQuery](c)
	if !ok {
		return
	}
	if _, err := h.Store.GetSectionInfo(ctx, sectionID); err != nil {
		writeError(c, err, "Section not found")
		return
	}
	rows, err := h.Store.ListSectionEnrollments(ctx, db.ListSectionEnrollmentsParams{
		SectionID: sectionID,
		Status:    utils.ToNullableText(query.Status),
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]enrollment, 0, len(rows))
	for _, row := range rows {
		// The two queries select the same columns.
		items = append(items, newEnrollment(db.GetEnrollmentViewRow(row)))
	}
	response.OK(c, http.StatusOK, "Enrollments", items)
}

type enrollRequest struct {
	StudentID  string  `json:"student_id" label:"Student" binding:"required,uuid"`
	RollNumber *string `json:"roll_number" label:"Roll number" binding:"omitempty,max=20"`
	EnrolledOn *string `json:"enrolled_on" label:"Enrollment date" binding:"omitempty,date_format"`
}

// Enroll puts a student in a section. The enrollment date defaults to today
// where the institution is.
func (h *Handler) Enroll(c *gin.Context) {
	ctx := c.Request.Context()

	sectionID, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[enrollRequest](c)
	if !ok {
		return
	}
	id, err := h.Store.Enroll(ctx, db.CreateEnrollmentParams{
		StudentID:  utils.ToNullableUUID(req.StudentID),
		SectionID:  sectionID,
		RollNumber: utils.OptionalText(req.RollNumber),
		EnrolledOn: utils.PtrToNullableDate(req.EnrolledOn),
	})
	if err != nil {
		writeError(c, err, "Section not found")
		return
	}
	rlog.Info(c, "student enrolled", "enrollment_id", utils.UUIDText(id), "section_id", utils.UUIDText(sectionID))
	h.respondEnrollment(c, id, http.StatusCreated, "Student enrolled")
}

// Enroll checks the student and the section's capacity and creates the
// enrollment. The section is locked for the check, so two enrollments can't
// both take its last seat.
func (s *Store) Enroll(ctx context.Context, params db.CreateEnrollmentParams) (pgtype.UUID, error) {
	var id pgtype.UUID
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		section, err := q.GetSectionForUpdate(ctx, params.SectionID)
		if err != nil {
			return err
		}
		if err := requireRole(ctx, q, constants.RoleStudent, params.StudentID); err != nil {
			return err
		}
		if err := checkCapacity(ctx, q, section); err != nil {
			return err
		}
		if !params.EnrolledOn.Valid {
			if params.EnrolledOn, err = q.InstitutionToday(ctx); err != nil {
				return err
			}
		}
		created, err := q.CreateEnrollment(ctx, params)
		if err != nil {
			return err
		}
		id = created.ID
		return nil
	})
	return id, err
}

// checkCapacity refuses one more active student in a full section. Call it
// with the section locked.
func checkCapacity(ctx context.Context, q *db.Queries, section db.Section) error {
	if !section.Capacity.Valid {
		return nil
	}
	active, err := q.CountActiveEnrollments(ctx, section.ID)
	if err != nil {
		return err
	}
	if active >= section.Capacity.Int32 {
		return newRuleError(http.StatusConflict, constants.SectionFull, "The section is full")
	}
	return nil
}

type updateEnrollmentRequest struct {
	Status     string  `json:"status" binding:"required,oneof=active completed withdrawn transferred"`
	RollNumber *string `json:"roll_number" label:"Roll number" binding:"omitempty,max=20"`
	EndedOn    *string `json:"ended_on" label:"End date" binding:"omitempty,date_format"`
}

// UpdateEnrollment changes an enrollment's status and roll number. Ending one
// (completed, withdrawn, transferred) records the end date, today by default;
// making it active again clears it.
func (h *Handler) UpdateEnrollment(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[updateEnrollmentRequest](c)
	if !ok {
		return
	}
	if req.Status == enrollmentActive && req.EndedOn != nil {
		response.Error(c, http.StatusBadRequest, constants.InvalidDates, "An active enrollment has no end date")
		return
	}
	err := h.Store.UpdateEnrollmentChecked(c.Request.Context(), db.UpdateEnrollmentParams{
		ID:         id,
		Status:     req.Status,
		RollNumber: utils.OptionalText(req.RollNumber),
		EndedOn:    utils.PtrToNullableDate(req.EndedOn),
	})
	if err != nil {
		writeError(c, err, "Enrollment not found")
		return
	}
	rlog.Info(c, "enrollment updated", "enrollment_id", utils.UUIDText(id), "status", req.Status)
	h.respondEnrollment(c, id, http.StatusOK, "Enrollment updated")
}

// UpdateEnrollmentChecked applies the change with the end date filled in, and
// checks capacity when an ended enrollment becomes active again.
func (s *Store) UpdateEnrollmentChecked(ctx context.Context, params db.UpdateEnrollmentParams) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		// The section is locked before the enrollment, the order deleting a
		// section takes them in; the other order can deadlock with it. An
		// enrollment's section never changes, so reading it unlocked is safe.
		unlocked, err := q.GetEnrollment(ctx, params.ID)
		if err != nil {
			return err
		}
		section, err := q.GetSectionForUpdate(ctx, unlocked.SectionID)
		if err != nil {
			return err
		}
		current, err := q.GetEnrollmentForUpdate(ctx, params.ID)
		if err != nil {
			return err
		}

		switch {
		case params.Status == enrollmentActive:
			params.EndedOn = pgtype.Date{}
			if current.Status != enrollmentActive {
				if err := checkCapacity(ctx, q, section); err != nil {
					return err
				}
			}
		case !params.EndedOn.Valid && current.EndedOn.Valid:
			// Moving between ended statuses keeps the date it ended.
			params.EndedOn = current.EndedOn
		case !params.EndedOn.Valid:
			if params.EndedOn, err = q.InstitutionToday(ctx); err != nil {
				return err
			}
		}

		_, err = q.UpdateEnrollment(ctx, params)
		return err
	})
}

// respondEnrollment answers a successful write with the enrollment as it now
// is.
func (h *Handler) respondEnrollment(c *gin.Context, id pgtype.UUID, status int, message string) {
	row, err := h.Store.GetEnrollmentView(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Enrollment not found")
		return
	}
	response.OK(c, status, message, newEnrollment(row))
}
