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

// ref is a related record named in a response: the program of a section, say.
type ref struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// optionalRef is a ref for a nullable reference, nil when there is none.
func optionalRef(id pgtype.UUID, name pgtype.Text) *ref {
	if !id.Valid {
		return nil
	}
	return &ref{ID: utils.UUIDText(id), Name: name.String}
}

type programRef struct {
	ID   string `json:"id"`
	Code string `json:"code"`
	Name string `json:"name"`
}

type levelRef struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Position int16  `json:"position"`
}

// sectionSummary matches SectionSchema in @repo/types.
type sectionSummary struct {
	ID           string     `json:"id"`
	Name         string     `json:"name"`
	Capacity     *int32     `json:"capacity,omitempty"`
	Program      programRef `json:"program"`
	Level        levelRef   `json:"level"`
	AcademicYear ref        `json:"academic_year"`
	AcademicTerm *ref       `json:"academic_term,omitempty"`
	ClassTeacher *ref       `json:"class_teacher,omitempty"`
	StudentCount int32      `json:"student_count"`
	CourseCount  int32      `json:"course_count"`
	CreatedAt    time.Time  `json:"created_at"`
}

func newSectionSummary(r db.ListSectionsRow) sectionSummary {
	return sectionSummary{
		ID:           utils.UUIDText(r.ID),
		Name:         r.Name,
		Capacity:     utils.Int4Ptr(r.Capacity),
		Program:      programRef{ID: utils.UUIDText(r.ProgramID), Code: r.ProgramCode, Name: r.ProgramName},
		Level:        levelRef{ID: utils.UUIDText(r.ProgramLevelID), Name: r.LevelName, Position: r.LevelPosition},
		AcademicYear: ref{ID: utils.UUIDText(r.AcademicYearID), Name: r.AcademicYearName},
		AcademicTerm: optionalRef(r.AcademicTermID, r.AcademicTermName),
		ClassTeacher: optionalRef(r.ClassTeacherID, r.ClassTeacherName),
		StudentCount: r.StudentCount,
		CourseCount:  r.CourseCount,
		CreatedAt:    r.CreatedAt.Time,
	}
}

type subjectRef struct {
	ID          string   `json:"id"`
	Code        string   `json:"code"`
	Name        string   `json:"name"`
	CreditHours *float64 `json:"credit_hours,omitempty"`
}

type courseTeacher struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	IsLead bool   `json:"is_lead"`
}

// sectionCourse matches SectionCourseSchema in @repo/types.
type sectionCourse struct {
	ID       string          `json:"id"`
	Subject  subjectRef      `json:"subject"`
	Teachers []courseTeacher `json:"teachers"`
}

// sectionDetail matches SectionDetailSchema in @repo/types.
type sectionDetail struct {
	sectionSummary
	Courses []sectionCourse `json:"courses"`
}

// coursesBySection loads the courses of the given sections with their
// teachers, keyed by section ID.
func (s *Store) coursesBySection(ctx context.Context, sectionIDs []pgtype.UUID) (map[pgtype.UUID][]sectionCourse, error) {
	courses, err := s.ListCoursesBySections(ctx, sectionIDs)
	if err != nil {
		return nil, err
	}
	teachers, err := s.ListCourseTeachersBySections(ctx, sectionIDs)
	if err != nil {
		return nil, err
	}

	byCourse := make(map[pgtype.UUID][]courseTeacher, len(courses))
	for _, t := range teachers {
		byCourse[t.CourseID] = append(byCourse[t.CourseID], courseTeacher{
			ID:     utils.UUIDText(t.TeacherID),
			Name:   t.TeacherName,
			IsLead: t.IsLead,
		})
	}

	out := make(map[pgtype.UUID][]sectionCourse, len(sectionIDs))
	for _, c := range courses {
		courseTeachers := byCourse[c.ID]
		if courseTeachers == nil {
			courseTeachers = []courseTeacher{}
		}
		out[c.SectionID] = append(out[c.SectionID], sectionCourse{
			ID: utils.UUIDText(c.ID),
			Subject: subjectRef{
				ID:          utils.UUIDText(c.SubjectID),
				Code:        c.SubjectCode,
				Name:        c.SubjectName,
				CreditHours: utils.NumericPtr(c.CreditHours),
			},
			Teachers: courseTeachers,
		})
	}
	return out, nil
}

// sectionDetail loads one section with its courses. pgx.ErrNoRows means there
// is no such section.
func (s *Store) sectionDetail(ctx context.Context, id pgtype.UUID) (sectionDetail, error) {
	info, err := s.GetSectionInfo(ctx, id)
	if err != nil {
		return sectionDetail{}, err
	}
	courses, err := s.coursesBySection(ctx, []pgtype.UUID{id})
	if err != nil {
		return sectionDetail{}, err
	}
	detail := sectionDetail{
		// The two queries select the same columns.
		sectionSummary: newSectionSummary(db.ListSectionsRow(info)),
		Courses:        courses[id],
	}
	if detail.Courses == nil {
		detail.Courses = []sectionCourse{}
	}
	return detail, nil
}

type listSectionsQuery struct {
	validator.PageQuery
	AcademicYearID string `form:"academic_year_id" label:"Academic year" binding:"omitempty,uuid"`
	AcademicTermID string `form:"academic_term_id" label:"Term" binding:"omitempty,uuid"`
	ProgramID      string `form:"program_id" label:"Program" binding:"omitempty,uuid"`
	ProgramLevelID string `form:"program_level_id" label:"Level" binding:"omitempty,uuid"`
}

// ListSections returns a page of sections, newest year first, then by
// program, level, term and name. Every filter is optional.
func (h *Handler) ListSections(c *gin.Context) {
	ctx := c.Request.Context()

	query, ok := validator.BindQuery[listSectionsQuery](c)
	if !ok {
		return
	}
	page, limit, offset := query.Normalized()
	filter := db.CountSectionsParams{
		AcademicYearID: utils.ToNullableUUID(query.AcademicYearID),
		AcademicTermID: utils.ToNullableUUID(query.AcademicTermID),
		ProgramID:      utils.ToNullableUUID(query.ProgramID),
		ProgramLevelID: utils.ToNullableUUID(query.ProgramLevelID),
	}

	rows, err := h.Store.ListSections(ctx, db.ListSectionsParams{
		AcademicYearID: filter.AcademicYearID,
		AcademicTermID: filter.AcademicTermID,
		ProgramID:      filter.ProgramID,
		ProgramLevelID: filter.ProgramLevelID,
		Limit:          pgtype.Int4{Int32: int32(limit), Valid: true},
		Offset:         pgtype.Int4{Int32: int32(offset), Valid: true},
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	total, err := h.Store.CountSections(ctx, filter)
	if err != nil {
		writeError(c, err, "")
		return
	}

	items := make([]sectionSummary, 0, len(rows))
	for _, row := range rows {
		items = append(items, newSectionSummary(row))
	}
	c.JSON(http.StatusOK, response.Body{
		Success: true,
		Message: "Sections",
		Data:    items,
		Meta:    response.NewPaginationMeta(int(total), page, limit),
	})
}

// GetSection returns a section with its courses and their teachers.
func (h *Handler) GetSection(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	detail, err := h.Store.sectionDetail(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Section not found")
		return
	}
	response.OK(c, http.StatusOK, "Section", detail)
}

type createSectionRequest struct {
	ProgramLevelID string  `json:"program_level_id" label:"Level" binding:"required,uuid"`
	AcademicYearID string  `json:"academic_year_id" label:"Academic year" binding:"required,uuid"`
	AcademicTermID *string `json:"academic_term_id" label:"Term" binding:"omitempty,uuid"`
	Name           string  `json:"name" binding:"required,max=50"`
	ClassTeacherID *string `json:"class_teacher_id" label:"Class teacher" binding:"omitempty,uuid"`
	Capacity       *int32  `json:"capacity" binding:"omitempty,gte=1,lte=10000"`
}

// CreateSection adds a section and gives it a course for every subject in its
// level's curriculum.
func (h *Handler) CreateSection(c *gin.Context) {
	ctx := c.Request.Context()

	req, ok := validator.BindJSON[createSectionRequest](c)
	if !ok {
		return
	}
	id, err := h.Store.CreateSectionWithCourses(ctx, db.CreateSectionParams{
		ProgramLevelID: utils.ToNullableUUID(req.ProgramLevelID),
		AcademicYearID: utils.ToNullableUUID(req.AcademicYearID),
		AcademicTermID: utils.PtrToNullableUUID(req.AcademicTermID),
		Name:           req.Name,
		ClassTeacherID: utils.PtrToNullableUUID(req.ClassTeacherID),
		Capacity:       utils.PtrToNullableInt4(req.Capacity),
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	rlog.Info(c, "section created", "section_id", utils.UUIDText(id))
	h.respondSection(c, id, http.StatusCreated, "Section created")
}

// CreateSectionWithCourses creates the section and its courses together, so a
// section never exists without the curriculum it was created from.
func (s *Store) CreateSectionWithCourses(ctx context.Context, params db.CreateSectionParams) (pgtype.UUID, error) {
	var id pgtype.UUID
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if params.ClassTeacherID.Valid {
			if err := requireRole(ctx, q, constants.RoleTeacher, params.ClassTeacherID); err != nil {
				return err
			}
		}
		section, err := q.CreateSection(ctx, params)
		if err != nil {
			return err
		}
		id = section.ID
		return q.CreateCoursesFromCurriculum(ctx, db.CreateCoursesFromCurriculumParams{
			SectionID:      section.ID,
			ProgramLevelID: section.ProgramLevelID,
		})
	})
	return id, err
}

// updateSectionRequest holds what can change about a section. Its level, year
// and term are fixed once created, since enrollments copy them.
type updateSectionRequest struct {
	Name           string  `json:"name" binding:"required,max=50"`
	ClassTeacherID *string `json:"class_teacher_id" label:"Class teacher" binding:"omitempty,uuid"`
	Capacity       *int32  `json:"capacity" binding:"omitempty,gte=1,lte=10000"`
}

func (h *Handler) UpdateSection(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[updateSectionRequest](c)
	if !ok {
		return
	}
	err := h.Store.UpdateSectionChecked(c.Request.Context(), db.UpdateSectionParams{
		ID:             id,
		Name:           req.Name,
		ClassTeacherID: utils.PtrToNullableUUID(req.ClassTeacherID),
		Capacity:       utils.PtrToNullableInt4(req.Capacity),
	})
	if err != nil {
		writeError(c, err, "Section not found")
		return
	}
	rlog.Info(c, "section updated", "section_id", utils.UUIDText(id))
	h.respondSection(c, id, http.StatusOK, "Section updated")
}

// UpdateSectionChecked updates a section unless the class teacher isn't a
// teacher or the capacity is below the students already enrolled. The section
// is locked, as enrolling does, so the count can't change in between.
func (s *Store) UpdateSectionChecked(ctx context.Context, params db.UpdateSectionParams) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if _, err := q.GetSectionForUpdate(ctx, params.ID); err != nil {
			return err
		}
		if params.ClassTeacherID.Valid {
			if err := requireRole(ctx, q, constants.RoleTeacher, params.ClassTeacherID); err != nil {
				return err
			}
		}
		if params.Capacity.Valid {
			active, err := q.CountActiveEnrollments(ctx, params.ID)
			if err != nil {
				return err
			}
			if active > params.Capacity.Int32 {
				return newRuleError(http.StatusConflict, constants.SectionFull,
					"More students are already enrolled than this capacity allows")
			}
		}
		_, err := q.UpdateSection(ctx, params)
		return err
	})
}

// DeleteSection removes a section and its courses. A section with any
// enrollment, past or present, stays: it is part of those students' records.
func (h *Handler) DeleteSection(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	n, err := h.Store.DeleteSection(c.Request.Context(), id)
	if err != nil {
		inUse := "This section has enrollments; it can't be deleted"
		if database.ViolatedConstraint(err) == "assignments_course_id_fkey" {
			inUse = "This section's courses have assignments; it can't be deleted"
		}
		writeDeleteError(c, err, inUse)
		return
	}
	if n == 0 {
		writeNotFound(c, "Section not found")
		return
	}
	rlog.Info(c, "section deleted", "section_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Section deleted", nil)
}

type addCourseRequest struct {
	SubjectID string `json:"subject_id" label:"Subject" binding:"required,uuid"`
}

// AddCourse adds a subject to a section beyond its curriculum, such as an
// elective only this section offers.
func (h *Handler) AddCourse(c *gin.Context) {
	ctx := c.Request.Context()

	sectionID, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[addCourseRequest](c)
	if !ok {
		return
	}
	if _, err := h.Store.GetSectionInfo(ctx, sectionID); err != nil {
		writeError(c, err, "Section not found")
		return
	}
	course, err := h.Store.CreateCourse(ctx, db.CreateCourseParams{
		SectionID: sectionID,
		SubjectID: utils.ToNullableUUID(req.SubjectID),
	})
	if err != nil {
		writeError(c, err, "")
		return
	}
	rlog.Info(c, "course added", "course_id", utils.UUIDText(course.ID), "section_id", utils.UUIDText(sectionID))
	h.respondSection(c, sectionID, http.StatusCreated, "Course added")
}

// DeleteCourse removes a course and its teacher assignments.
func (h *Handler) DeleteCourse(c *gin.Context) {
	id, ok := pathID(c)
	if !ok {
		return
	}
	n, err := h.Store.DeleteCourse(c.Request.Context(), id)
	if err != nil {
		writeDeleteError(c, err, "This course has records that depend on it; it can't be deleted")
		return
	}
	if n == 0 {
		writeNotFound(c, "Course not found")
		return
	}
	rlog.Info(c, "course deleted", "course_id", utils.UUIDText(id))
	response.OK(c, http.StatusOK, "Course deleted", nil)
}

type courseTeacherItem struct {
	TeacherID string `json:"teacher_id" label:"Teacher" binding:"required,uuid"`
	IsLead    bool   `json:"is_lead" label:"Lead"`
}

type setCourseTeachersRequest struct {
	Teachers []courseTeacherItem `json:"teachers" binding:"required,max=10,dive"`
}

// SetCourseTeachers replaces who teaches a course. An empty list leaves the
// course without teachers.
func (h *Handler) SetCourseTeachers(c *gin.Context) {
	ctx := c.Request.Context()

	id, ok := pathID(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[setCourseTeachersRequest](c)
	if !ok {
		return
	}
	sectionID, err := h.Store.SetCourseTeachers(ctx, id, req.Teachers)
	if err != nil {
		writeError(c, err, "Course not found")
		return
	}
	rlog.Info(c, "course teachers set", "course_id", utils.UUIDText(id), "count", len(req.Teachers))
	h.respondSection(c, sectionID, http.StatusOK, "Teachers updated")
}

// SetCourseTeachers replaces the course's teachers, each of whom must hold
// the teacher role. It returns the course's section.
func (s *Store) SetCourseTeachers(ctx context.Context, courseID pgtype.UUID, items []courseTeacherItem) (pgtype.UUID, error) {
	ids := make([]pgtype.UUID, 0, len(items))
	leads := make([]bool, 0, len(items))
	seen := make(map[pgtype.UUID]bool, len(items))
	for _, item := range items {
		id := utils.ToNullableUUID(item.TeacherID)
		if seen[id] {
			return pgtype.UUID{}, newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A teacher is listed twice")
		}
		seen[id] = true
		ids = append(ids, id)
		leads = append(leads, item.IsLead)
	}

	var sectionID pgtype.UUID
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		// Locked so two replacements run one after the other: otherwise each
		// deletes only the rows it can see, and the lists merge.
		course, err := q.GetCourseForUpdate(ctx, courseID)
		if err != nil {
			return err
		}
		sectionID = course.SectionID
		if err := requireRole(ctx, q, constants.RoleTeacher, ids...); err != nil {
			return err
		}
		if err := q.DeleteCourseTeachers(ctx, courseID); err != nil {
			return err
		}
		if len(ids) == 0 {
			return nil
		}
		return q.InsertCourseTeachers(ctx, db.InsertCourseTeachersParams{
			CourseID:   courseID,
			TeacherIds: ids,
			IsLeads:    leads,
		})
	})
	return sectionID, err
}

// respondSection answers a successful write with the section as it now is.
func (h *Handler) respondSection(c *gin.Context, id pgtype.UUID, status int, message string) {
	detail, err := h.Store.sectionDetail(c.Request.Context(), id)
	if err != nil {
		writeError(c, err, "Section not found")
		return
	}
	response.OK(c, status, message, detail)
}

// requireRole checks that every user exists and holds role. The rows are locked
// so a role change in flight waits for the caller's transaction, but a later
// revoke doesn't undo the assignment: removing a role doesn't yet check where
// the user teaches or studies.
func requireRole(ctx context.Context, q *db.Queries, role string, ids ...pgtype.UUID) error {
	if len(ids) == 0 {
		return nil
	}
	rows, err := q.GetUserRolesForShare(ctx, ids)
	if err != nil {
		return err
	}
	found := make(map[pgtype.UUID][]string, len(rows))
	for _, row := range rows {
		found[row.ID] = row.Roles
	}
	for _, id := range ids {
		roles, ok := found[id]
		if !ok {
			return newRuleError(http.StatusBadRequest, constants.InvalidReference, "A chosen user doesn't exist")
		}
		if !constants.HasAnyRole(roles, role) {
			return roleMissing(role)
		}
	}
	return nil
}

func roleMissing(role string) *ruleError {
	if role == constants.RoleStudent {
		return newRuleError(http.StatusBadRequest, constants.NotAStudent, "The chosen user isn't a student")
	}
	return newRuleError(http.StatusBadRequest, constants.NotATeacher, "The chosen user isn't a teacher")
}
