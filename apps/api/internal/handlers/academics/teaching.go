package academics

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/authz"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// teacherCourse matches TeacherCourseSchema in @repo/types.
type teacherCourse struct {
	ID           string     `json:"id"`
	IsLead       bool       `json:"is_lead"`
	Subject      subjectRef `json:"subject"`
	Section      ref        `json:"section"`
	LevelName    string     `json:"level_name"`
	Program      ref        `json:"program"`
	AcademicYear ref        `json:"academic_year"`
	AcademicTerm *ref       `json:"academic_term,omitempty"`
	StudentCount int32      `json:"student_count"`
}

type teacherCoursesQuery struct {
	AcademicYearID string `form:"academic_year_id" label:"Academic year" binding:"omitempty,uuid"`
}

// ListMyCourses returns the courses the signed-in teacher teaches, in the
// given academic year, or the current one when none is given (every year if
// no year is current).
func (h *Handler) ListMyCourses(c *gin.Context) {
	ctx := c.Request.Context()

	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	query, ok := validator.BindQuery[teacherCoursesQuery](c)
	if !ok {
		return
	}
	yearID := utils.ToNullableUUID(query.AcademicYearID)
	if !yearID.Valid {
		current, err := h.Store.GetCurrentAcademicYear(ctx)
		switch {
		case err == nil:
			yearID = current.ID
		case !errors.Is(err, pgx.ErrNoRows):
			writeError(c, err, "")
			return
		}
	}

	rows, err := h.Store.ListTeacherCourses(ctx, db.ListTeacherCoursesParams{TeacherID: actor.ID, AcademicYearID: yearID})
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]teacherCourse, 0, len(rows))
	for _, r := range rows {
		items = append(items, teacherCourse{
			ID:           utils.UUIDText(r.ID),
			IsLead:       r.IsLead,
			Subject:      subjectRef{ID: utils.UUIDText(r.SubjectID), Code: r.SubjectCode, Name: r.SubjectName},
			Section:      ref{ID: utils.UUIDText(r.SectionID), Name: r.SectionName},
			LevelName:    r.LevelName,
			Program:      ref{ID: utils.UUIDText(r.ProgramID), Name: r.ProgramName},
			AcademicYear: ref{ID: utils.UUIDText(r.AcademicYearID), Name: r.AcademicYearName},
			AcademicTerm: optionalRef(r.AcademicTermID, r.AcademicTermName),
			StudentCount: r.StudentCount,
		})
	}
	response.OK(c, http.StatusOK, "Courses", items)
}

// courseStudent matches CourseStudentSchema in @repo/types. Teachers see names
// and roll numbers, not contact details.
type courseStudent struct {
	EnrollmentID string  `json:"enrollment_id"`
	StudentID    string  `json:"student_id"`
	Name         string  `json:"name"`
	RollNumber   *string `json:"roll_number,omitempty"`
}

// ListCourseStudents returns the active students of a course the signed-in
// teacher teaches or is class teacher for. Any other course answers 404, the
// same as one that doesn't exist, so IDs can't be probed.
func (h *Handler) ListCourseStudents(c *gin.Context) {
	ctx := c.Request.Context()

	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	courseID, ok := pathID(c)
	if !ok {
		return
	}
	allowed, err := authz.CanTeachCourse(ctx, h.Store, courseID, actor.ID)
	if err != nil {
		writeError(c, err, "")
		return
	}
	if !allowed {
		writeNotFound(c, "Course not found")
		return
	}

	rows, err := h.Store.ListCourseStudents(ctx, courseID)
	if err != nil {
		writeError(c, err, "")
		return
	}
	items := make([]courseStudent, 0, len(rows))
	for _, r := range rows {
		items = append(items, courseStudent{
			EnrollmentID: utils.UUIDText(r.EnrollmentID),
			StudentID:    utils.UUIDText(r.StudentID),
			Name:         r.StudentName,
			RollNumber:   utils.TextPtr(r.RollNumber),
		})
	}
	response.OK(c, http.StatusOK, "Students", items)
}

type studentYear struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	IsCurrent bool   `json:"is_current"`
}

// studentEnrollment matches StudentEnrollmentSchema in @repo/types.
type studentEnrollment struct {
	ID           string          `json:"id"`
	Status       string          `json:"status"`
	RollNumber   *string         `json:"roll_number,omitempty"`
	EnrolledOn   string          `json:"enrolled_on"`
	EndedOn      *string         `json:"ended_on,omitempty"`
	Section      ref             `json:"section"`
	LevelName    string          `json:"level_name"`
	Program      ref             `json:"program"`
	AcademicYear studentYear     `json:"academic_year"`
	AcademicTerm *ref            `json:"academic_term,omitempty"`
	ClassTeacher *string         `json:"class_teacher_name,omitempty"`
	Courses      []sectionCourse `json:"courses"`
}

// ListMyEnrollments returns the signed-in student's enrollments, newest
// first, each with its courses and their teachers.
func (h *Handler) ListMyEnrollments(c *gin.Context) {
	ctx := c.Request.Context()

	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	rows, err := h.Store.ListStudentEnrollments(ctx, actor.ID)
	if err != nil {
		writeError(c, err, "")
		return
	}
	sectionIDs := make([]pgtype.UUID, 0, len(rows))
	for _, r := range rows {
		sectionIDs = append(sectionIDs, r.SectionID)
	}
	courses, err := h.Store.coursesBySection(ctx, sectionIDs)
	if err != nil {
		writeError(c, err, "")
		return
	}

	items := make([]studentEnrollment, 0, len(rows))
	for _, r := range rows {
		sectionCourses := courses[r.SectionID]
		if sectionCourses == nil {
			sectionCourses = []sectionCourse{}
		}
		items = append(items, studentEnrollment{
			ID:           utils.UUIDText(r.ID),
			Status:       r.Status,
			RollNumber:   utils.TextPtr(r.RollNumber),
			EnrolledOn:   utils.DateText(r.EnrolledOn),
			EndedOn:      utils.DatePtr(r.EndedOn),
			Section:      ref{ID: utils.UUIDText(r.SectionID), Name: r.SectionName},
			LevelName:    r.LevelName,
			Program:      ref{ID: utils.UUIDText(r.ProgramID), Name: r.ProgramName},
			AcademicYear: studentYear{ID: utils.UUIDText(r.AcademicYearID), Name: r.AcademicYearName, IsCurrent: r.AcademicYearIsCurrent},
			AcademicTerm: optionalRef(r.AcademicTermID, r.AcademicTermName),
			ClassTeacher: utils.TextPtr(r.ClassTeacherName),
			Courses:      sectionCourses,
		})
	}
	response.OK(c, http.StatusOK, "Enrollments", items)
}
