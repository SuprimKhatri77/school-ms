package academics

import (
	"context"
	"net/http"
	"strings"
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

// program matches ProgramSchema in @repo/types.
type program struct {
	ID          string    `json:"id"`
	Code        string    `json:"code"`
	Name        string    `json:"name"`
	Description *string   `json:"description,omitempty"`
	AdvancesBy  string    `json:"advances_by"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

func newProgram(p db.Program) program {
	return program{
		ID:          utils.UUIDText(p.ID),
		Code:        p.Code,
		Name:        p.Name,
		Description: utils.TextPtr(p.Description),
		AdvancesBy:  p.AdvancesBy,
		IsActive:    p.IsActive,
		CreatedAt:   p.CreatedAt.Time,
		UpdatedAt:   p.UpdatedAt.Time,
	}
}

// programListItem matches ProgramListItemSchema in @repo/types.
type programListItem struct {
	program
	LevelCount int `json:"level_count"`
}

// curriculumSubject matches CurriculumSubjectSchema in @repo/types.
type curriculumSubject struct {
	SubjectID   string   `json:"subject_id"`
	Code        string   `json:"code"`
	Name        string   `json:"name"`
	CreditHours *float64 `json:"credit_hours,omitempty"`
	IsElective  bool     `json:"is_elective"`
}

// programLevel matches ProgramLevelSchema in @repo/types.
type programLevel struct {
	ID       string              `json:"id"`
	Position int                 `json:"position"`
	Name     string              `json:"name"`
	Subjects []curriculumSubject `json:"subjects"`
}

// programDetail matches ProgramDetailSchema in @repo/types.
type programDetail struct {
	program
	Levels []programLevel `json:"levels"`
}

// loadProgramDetail reads a program's levels and curriculum with one query
// each, grouping the curriculum by level in Go.
func loadProgramDetail(ctx context.Context, q *db.Queries, p db.Program) (programDetail, error) {
	levels, err := q.ListProgramLevels(ctx, p.ID)
	if err != nil {
		return programDetail{}, err
	}
	curriculum, err := q.ListProgramCurriculum(ctx, p.ID)
	if err != nil {
		return programDetail{}, err
	}

	byLevel := make(map[pgtype.UUID][]curriculumSubject, len(levels))
	for _, row := range curriculum {
		byLevel[row.ProgramLevelID] = append(byLevel[row.ProgramLevelID], curriculumSubject{
			SubjectID:   utils.UUIDText(row.SubjectID),
			Code:        row.SubjectCode,
			Name:        row.SubjectName,
			CreditHours: utils.NumericPtr(row.CreditHours),
			IsElective:  row.IsElective,
		})
	}

	detail := programDetail{program: newProgram(p), Levels: make([]programLevel, 0, len(levels))}
	for _, l := range levels {
		subjects := byLevel[l.ID]
		if subjects == nil {
			subjects = []curriculumSubject{}
		}
		detail.Levels = append(detail.Levels, programLevel{
			ID:       utils.UUIDText(l.ID),
			Position: int(l.Position),
			Name:     l.Name,
			Subjects: subjects,
		})
	}
	return detail, nil
}

var errDuplicateLevelName = newRuleError(http.StatusBadRequest, constants.ValidationFailed, "Two levels can't share a name")

// levelInput is one level of a requested list; ID is invalid for a new level.
type levelInput struct {
	ID   pgtype.UUID
	Name string
}

// checkLevelNames rejects a list where two names match, ignoring case.
func checkLevelNames(names []string) error {
	seen := make(map[string]bool, len(names))
	for _, name := range names {
		key := strings.ToLower(name)
		if seen[key] {
			return errDuplicateLevelName
		}
		seen[key] = true
	}
	return nil
}

// programDetailByID returns a program with its levels and curriculum.
func (s *Store) programDetailByID(ctx context.Context, id pgtype.UUID) (programDetail, error) {
	p, err := s.GetProgram(ctx, id)
	if err != nil {
		return programDetail{}, err
	}
	return loadProgramDetail(ctx, s.Queries, p)
}

// createProgramWithLevels creates a program and its levels, numbered from 1,
// in one transaction.
func (s *Store) createProgramWithLevels(ctx context.Context, params db.CreateProgramParams, levelNames []string) (programDetail, error) {
	if err := checkLevelNames(levelNames); err != nil {
		return programDetail{}, err
	}
	var detail programDetail
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		p, err := q.CreateProgram(ctx, params)
		if err != nil {
			return err
		}
		for i, name := range levelNames {
			if _, err := q.CreateProgramLevel(ctx, db.CreateProgramLevelParams{
				ProgramID: p.ID,
				Position:  int16(i + 1),
				Name:      name,
			}); err != nil {
				return err
			}
		}
		detail, err = loadProgramDetail(ctx, q, p)
		return err
	})
	return detail, err
}

// setProgramLevels makes items the program's levels, in order. A level with an
// ID keeps its curriculum and sections; one without is created; one left out is
// deleted, unless it has sections or admission rounds.
func (s *Store) setProgramLevels(ctx context.Context, programID pgtype.UUID, items []levelInput) (programDetail, error) {
	var detail programDetail
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		p, err := q.GetProgramForUpdate(ctx, programID)
		if err != nil {
			return err
		}
		existing, err := q.ListProgramLevels(ctx, programID)
		if err != nil {
			return err
		}
		owned := make(map[pgtype.UUID]bool, len(existing))
		for _, l := range existing {
			owned[l.ID] = true
		}

		keep := make([]pgtype.UUID, 0, len(items))
		names := make([]string, 0, len(items))
		listed := make(map[pgtype.UUID]bool, len(items))
		for _, item := range items {
			names = append(names, item.Name)
			if !item.ID.Valid {
				continue
			}
			if !owned[item.ID] {
				return newRuleError(http.StatusBadRequest, constants.InvalidReference, "A level doesn't belong to this program")
			}
			if listed[item.ID] {
				return newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A level is listed twice")
			}
			listed[item.ID] = true
			keep = append(keep, item.ID)
		}
		if err := checkLevelNames(names); err != nil {
			return err
		}

		if _, err := q.DeleteProgramLevelsExcept(ctx, db.DeleteProgramLevelsExceptParams{
			ProgramID: programID,
			KeepIds:   keep,
		}); err != nil {
			if database.IsForeignKeyViolation(err) {
				return newRuleError(http.StatusConflict, constants.InUse, "A level you removed has sections or admission rounds; keep it or move them first")
			}
			return err
		}
		if err := q.ParkProgramLevels(ctx, programID); err != nil {
			return err
		}
		for i, item := range items {
			position := int16(i + 1)
			if item.ID.Valid {
				_, err = q.UpdateProgramLevel(ctx, db.UpdateProgramLevelParams{
					ID: item.ID, ProgramID: programID, Position: position, Name: item.Name,
				})
			} else {
				_, err = q.CreateProgramLevel(ctx, db.CreateProgramLevelParams{
					ProgramID: programID, Position: position, Name: item.Name,
				})
			}
			if err != nil {
				return err
			}
		}
		detail, err = loadProgramDetail(ctx, q, p)
		return err
	})
	return detail, err
}

// curriculumItem is one subject of a level's curriculum.
type curriculumItem struct {
	SubjectID  pgtype.UUID
	IsElective bool
}

// setCurriculum replaces a level's subjects with items and returns the level's
// program.
func (s *Store) setCurriculum(ctx context.Context, levelID pgtype.UUID, items []curriculumItem) (programDetail, error) {
	var detail programDetail
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		level, err := q.GetProgramLevel(ctx, levelID)
		if err != nil {
			return err
		}
		// Serializes edits of the program's levels and curricula, so two
		// replacements of this curriculum can't interleave.
		if _, err := q.GetProgramForUpdate(ctx, level.ProgramID); err != nil {
			return err
		}
		subjectIDs := make([]pgtype.UUID, 0, len(items))
		electives := make([]bool, 0, len(items))
		seen := make(map[pgtype.UUID]bool, len(items))
		for _, item := range items {
			if seen[item.SubjectID] {
				return newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A subject is listed twice")
			}
			seen[item.SubjectID] = true
			subjectIDs = append(subjectIDs, item.SubjectID)
			electives = append(electives, item.IsElective)
		}
		if err := q.DeleteCurriculumSubjects(ctx, levelID); err != nil {
			return err
		}
		if len(items) > 0 {
			if err := q.InsertCurriculumSubjects(ctx, db.InsertCurriculumSubjectsParams{
				ProgramLevelID: levelID,
				SubjectIds:     subjectIDs,
				IsElectives:    electives,
			}); err != nil {
				return err
			}
		}
		p, err := q.GetProgram(ctx, level.ProgramID)
		if err != nil {
			return err
		}
		detail, err = loadProgramDetail(ctx, q, p)
		return err
	})
	return detail, err
}

// ListPrograms returns every program with its number of levels.
func (h *Handler) ListPrograms(c *gin.Context) {
	rows, err := h.Store.ListPrograms(c.Request.Context())
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]programListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, programListItem{
			program: newProgram(db.Program{
				ID: row.ID, Code: row.Code, Name: row.Name, Description: row.Description,
				AdvancesBy: row.AdvancesBy, IsActive: row.IsActive,
				CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt,
			}),
			LevelCount: int(row.LevelCount),
		})
	}
	response.OK(c, http.StatusOK, "Programs", items)
}

func (h *Handler) GetProgram(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	detail, err := h.Store.programDetailByID(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Program not found")
		return
	}
	response.OK(c, http.StatusOK, "Program", detail)
}

// updateProgramRequest is the body of an update, which replaces every field.
type updateProgramRequest struct {
	Code        string  `json:"code" binding:"required,short_code"`
	Name        string  `json:"name" binding:"required,max=120"`
	Description *string `json:"description" binding:"omitempty,max=2000"`
	AdvancesBy  string  `json:"advances_by" label:"Advances by" binding:"required,oneof=year term"`
	IsActive    *bool   `json:"is_active" label:"Active"`
}

// active defaults is_active to true when the client leaves it out.
func (r updateProgramRequest) active() bool {
	return r.IsActive == nil || *r.IsActive
}

type levelNameRequest struct {
	Name string `json:"name" binding:"required,max=60"`
}

type createProgramRequest struct {
	updateProgramRequest
	Levels []levelNameRequest `json:"levels" binding:"omitempty,max=30,dive"`
}

func (h *Handler) CreateProgram(c *gin.Context) {
	req, ok := validator.BindJSON[createProgramRequest](c)
	if !ok {
		return
	}
	names := make([]string, 0, len(req.Levels))
	for _, l := range req.Levels {
		names = append(names, l.Name)
	}
	detail, err := h.Store.createProgramWithLevels(c.Request.Context(), db.CreateProgramParams{
		Code:        strings.ToUpper(req.Code),
		Name:        req.Name,
		Description: utils.OptionalText(req.Description),
		AdvancesBy:  req.AdvancesBy,
		IsActive:    req.active(),
	}, names)
	if err != nil {
		writeError(c, err, "")
		return
	}
	rlog.Info(c, "program created", "program_id", detail.ID, "code", detail.Code)
	response.OK(c, http.StatusCreated, "Program created", detail)
}

func (h *Handler) UpdateProgram(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[updateProgramRequest](c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	row, err := h.Store.UpdateProgram(ctx, db.UpdateProgramParams{
		ID:          id,
		Code:        strings.ToUpper(req.Code),
		Name:        req.Name,
		Description: utils.OptionalText(req.Description),
		AdvancesBy:  req.AdvancesBy,
		IsActive:    req.active(),
	})
	if err != nil {
		writeError(c, err, "Program not found")
		return
	}
	detail, err := loadProgramDetail(ctx, h.Store.Queries, row)
	if err != nil {
		writeError(c, err, "Program not found")
		return
	}
	rlog.Info(c, "program updated", "program_id", detail.ID)
	response.OK(c, http.StatusOK, "Program updated", detail)
}

// DeleteProgram removes a program with its levels and curricula, unless a
// level has sections or admission rounds.
func (h *Handler) DeleteProgram(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	n, err := h.Store.DeleteProgram(c.Request.Context(), id)
	if err != nil {
		writeDeleteError(c, err, "This program has sections or admission rounds; it can't be deleted")
		return
	}
	if n == 0 {
		writeNotFound(c, "Program not found")
		return
	}
	rlog.Info(c, "program deleted", "program_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Program deleted", nil)
}

type setLevelsRequest struct {
	Levels []struct {
		ID   *string `json:"id" binding:"omitempty,uuid"`
		Name string  `json:"name" binding:"required,max=60"`
	} `json:"levels" binding:"required,min=1,max=30,dive"`
}

func (h *Handler) SetProgramLevels(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[setLevelsRequest](c)
	if !ok {
		return
	}
	items := make([]levelInput, 0, len(req.Levels))
	for _, l := range req.Levels {
		items = append(items, levelInput{ID: utils.PtrToNullableUUID(l.ID), Name: l.Name})
	}
	detail, err := h.Store.setProgramLevels(c.Request.Context(), id, items)
	if err != nil {
		writeError(c, err, "Program not found")
		return
	}
	rlog.Info(c, "program levels updated", "program_id", detail.ID, "levels", len(detail.Levels))
	response.OK(c, http.StatusOK, "Levels updated", detail)
}

type setCurriculumRequest struct {
	Subjects []struct {
		SubjectID  string `json:"subject_id" label:"Subject" binding:"required,uuid"`
		IsElective bool   `json:"is_elective"`
	} `json:"subjects" binding:"required,max=100,dive"`
}

func (h *Handler) SetCurriculum(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[setCurriculumRequest](c)
	if !ok {
		return
	}
	items := make([]curriculumItem, 0, len(req.Subjects))
	for _, s := range req.Subjects {
		subjectID, err := utils.ConvertToUUID(s.SubjectID)
		if err != nil {
			writeError(c, err, "")
			return
		}
		items = append(items, curriculumItem{SubjectID: subjectID, IsElective: s.IsElective})
	}
	detail, err := h.Store.setCurriculum(c.Request.Context(), id, items)
	if err != nil {
		writeError(c, err, "Level not found")
		return
	}
	rlog.Info(c, "curriculum updated", "program_level_id", utils.UUIDText(id), "subjects", len(items))
	response.OK(c, http.StatusOK, "Curriculum updated", detail)
}
