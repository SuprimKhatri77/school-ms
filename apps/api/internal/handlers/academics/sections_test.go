package academics

import (
	"context"
	"net/http"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/authz"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

func sectionPath(id string) string { return "/admin/sections/" + id }

func courseIDs(d sectionDetail) map[string]string {
	out := map[string]string{}
	for _, c := range d.Courses {
		out[c.Subject.Code] = c.ID
	}
	return out
}

func TestSections(t *testing.T) {
	e := newTestEnv(t)
	year := e.year(3400)
	program, levels := e.program("year", 2)
	maths, science := e.subject(), e.subject()
	require.NoError(t, e.q.InsertCurriculumSubjects(t.Context(), insertCurriculum(levels[0].ID, maths.ID, science.ID)))
	teacher := e.user(constants.RoleTeacher)
	student := e.user(constants.RoleStudent)

	body := func(name string, extra map[string]any) map[string]any {
		b := map[string]any{
			"program_level_id": utils.UUIDText(levels[0].ID),
			"academic_year_id": utils.UUIDText(year.ID),
			"name":             name,
		}
		for k, v := range extra {
			b[k] = v
		}
		return b
	}

	var created sectionDetail
	t.Run("create copies the curriculum into courses", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/sections", body("A", map[string]any{
			"class_teacher_id": utils.UUIDText(teacher.ID), "capacity": 30,
		}))
		requireStatus(t, res, http.StatusCreated)
		created = decodeData[sectionDetail](t, res)
		assert.Equal(t, "A", created.Name)
		assert.Equal(t, utils.UUIDText(program.ID), created.Program.ID)
		assert.Equal(t, int16(1), created.Level.Position)
		assert.Nil(t, created.AcademicTerm)
		require.NotNil(t, created.ClassTeacher)
		assert.Equal(t, utils.UUIDText(teacher.ID), created.ClassTeacher.ID)
		assert.Len(t, created.Courses, 2)
		assert.Equal(t, int32(2), created.CourseCount)
		for _, c := range created.Courses {
			assert.Empty(t, c.Teachers)
		}
	})

	t.Run("refuses broken rules", func(t *testing.T) {
		otherYear := e.year(3401)
		otherTerm := e.term(otherYear, 1)
		termProgram, termLevels := e.program("term", 1)
		_ = termProgram

		cases := []struct {
			name   string
			body   map[string]any
			status int
			code   string
		}{
			{"duplicate name, any case", body("a", nil), http.StatusConflict, constants.AlreadyExists},
			{"class teacher without the role", body("B", map[string]any{"class_teacher_id": utils.UUIDText(student.ID)}), http.StatusBadRequest, constants.NotATeacher},
			{"class teacher who doesn't exist", body("B", map[string]any{"class_teacher_id": missingID}), http.StatusBadRequest, constants.InvalidReference},
			{"a term for a yearly program", body("B", map[string]any{
				"academic_year_id": utils.UUIDText(otherYear.ID), "academic_term_id": utils.UUIDText(otherTerm.ID),
			}), http.StatusBadRequest, constants.TermMismatch},
			{"no term for a term-based program", map[string]any{
				"program_level_id": utils.UUIDText(termLevels[0].ID), "academic_year_id": utils.UUIDText(year.ID), "name": "B",
			}, http.StatusBadRequest, constants.TermMismatch},
			{"a term of another year", map[string]any{
				"program_level_id": utils.UUIDText(termLevels[0].ID), "academic_year_id": utils.UUIDText(year.ID),
				"academic_term_id": utils.UUIDText(otherTerm.ID), "name": "B",
			}, http.StatusBadRequest, constants.TermMismatch},
			{"a level that doesn't exist", body("B", map[string]any{"program_level_id": missingID}), http.StatusBadRequest, constants.InvalidReference},
			{"capacity of zero", body("B", map[string]any{"capacity": 0}), http.StatusBadRequest, constants.ValidationFailed},
		}
		for _, tc := range cases {
			t.Run(tc.name, func(t *testing.T) {
				requireStatus(t, e.call(http.MethodPost, "/admin/sections", tc.body), tc.status, tc.code)
			})
		}
	})

	t.Run("list filters and pages", func(t *testing.T) {
		res := e.call(http.MethodGet, "/admin/sections?program_id="+utils.UUIDText(program.ID), nil)
		requireStatus(t, res, http.StatusOK)
		items := decodeData[[]sectionSummary](t, res)
		require.Len(t, items, 1)
		assert.Equal(t, created.ID, items[0].ID)

		res = e.call(http.MethodGet, "/admin/sections?program_level_id="+utils.UUIDText(levels[1].ID), nil)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[[]sectionSummary](t, res))

		requireStatus(t, e.call(http.MethodGet, "/admin/sections?program_id=nope", nil), http.StatusBadRequest, constants.InvalidQueryParam)
	})

	t.Run("update, and capacity can't drop below the enrolled students", func(t *testing.T) {
		res := e.call(http.MethodPut, sectionPath(created.ID), map[string]any{"name": "A1", "capacity": 1})
		requireStatus(t, res, http.StatusOK)
		updated := decodeData[sectionDetail](t, res)
		assert.Equal(t, "A1", updated.Name)
		assert.Nil(t, updated.ClassTeacher, "leaving the class teacher out clears it")

		requireStatus(t, e.call(http.MethodPost, sectionPath(created.ID)+"/enrollments",
			map[string]any{"student_id": utils.UUIDText(student.ID)}), http.StatusCreated)
		second := e.user(constants.RoleStudent)
		requireStatus(t, e.call(http.MethodPut, sectionPath(created.ID), map[string]any{"name": "A1", "capacity": 2}), http.StatusOK)
		requireStatus(t, e.call(http.MethodPost, sectionPath(created.ID)+"/enrollments",
			map[string]any{"student_id": utils.UUIDText(second.ID)}), http.StatusCreated)

		requireStatus(t, e.call(http.MethodPut, sectionPath(created.ID), map[string]any{"name": "A1", "capacity": 1}),
			http.StatusConflict, constants.SectionFull)
		requireStatus(t, e.call(http.MethodPut, sectionPath(missingID), map[string]any{"name": "X"}), http.StatusNotFound, constants.NotFound)
	})

	t.Run("courses: add, refuse duplicates, set teachers, delete", func(t *testing.T) {
		extra := e.subject()
		res := e.call(http.MethodPost, sectionPath(created.ID)+"/courses", map[string]any{"subject_id": utils.UUIDText(extra.ID)})
		requireStatus(t, res, http.StatusCreated)
		courses := courseIDs(decodeData[sectionDetail](t, res))
		require.Len(t, courses, 3)

		requireStatus(t, e.call(http.MethodPost, sectionPath(created.ID)+"/courses", map[string]any{"subject_id": utils.UUIDText(extra.ID)}),
			http.StatusConflict, constants.AlreadyExists)
		requireStatus(t, e.call(http.MethodPost, sectionPath(missingID)+"/courses", map[string]any{"subject_id": utils.UUIDText(extra.ID)}),
			http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPost, sectionPath(created.ID)+"/courses", map[string]any{"subject_id": missingID}),
			http.StatusBadRequest, constants.InvalidReference)

		coursePath := "/admin/courses/" + courses[maths.Code]
		second := e.user(constants.RoleTeacher, constants.RoleAdmin)
		res = e.call(http.MethodPut, coursePath+"/teachers", map[string]any{"teachers": []map[string]any{
			{"teacher_id": utils.UUIDText(teacher.ID), "is_lead": true},
			{"teacher_id": utils.UUIDText(second.ID)},
		}})
		requireStatus(t, res, http.StatusOK)
		for _, c := range decodeData[sectionDetail](t, res).Courses {
			if c.Subject.Code == maths.Code {
				require.Len(t, c.Teachers, 2)
				assert.True(t, c.Teachers[0].IsLead, "the lead comes first")
				assert.Equal(t, utils.UUIDText(teacher.ID), c.Teachers[0].ID)
			}
		}

		requireStatus(t, e.call(http.MethodPut, coursePath+"/teachers", map[string]any{"teachers": []map[string]any{
			{"teacher_id": utils.UUIDText(student.ID)},
		}}), http.StatusBadRequest, constants.NotATeacher)
		requireStatus(t, e.call(http.MethodPut, coursePath+"/teachers", map[string]any{"teachers": []map[string]any{
			{"teacher_id": utils.UUIDText(teacher.ID)}, {"teacher_id": utils.UUIDText(teacher.ID)},
		}}), http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, e.call(http.MethodPut, "/admin/courses/"+missingID+"/teachers", map[string]any{"teachers": []map[string]any{}}),
			http.StatusNotFound, constants.NotFound)

		res = e.call(http.MethodPut, coursePath+"/teachers", map[string]any{"teachers": []map[string]any{}})
		requireStatus(t, res, http.StatusOK)
		for _, c := range decodeData[sectionDetail](t, res).Courses {
			assert.Empty(t, c.Teachers)
		}

		requireStatus(t, e.call(http.MethodDelete, "/admin/courses/"+courses[extra.Code], nil), http.StatusOK)
		requireStatus(t, e.call(http.MethodDelete, "/admin/courses/"+courses[extra.Code], nil), http.StatusNotFound, constants.NotFound)
	})

	t.Run("delete", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodDelete, sectionPath(created.ID), nil), http.StatusConflict, constants.InUse)

		// No enrollments, but a course with an assignment: refused, saying why.
		withWork := e.section(levels[1], year, db.AcademicTerm{})
		course, err := e.q.CreateCourse(context.Background(), db.CreateCourseParams{SectionID: withWork.ID, SubjectID: e.subject().ID})
		require.NoError(t, err)
		_, err = e.tx.Exec(context.Background(), "INSERT INTO assignments (course_id, title, due_at) VALUES ($1, 'Homework', NOW())", course.ID)
		require.NoError(t, err)
		res := e.call(http.MethodDelete, sectionPath(utils.UUIDText(withWork.ID)), nil)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
		assert.Equal(t, "This section's courses have assignments; it can't be deleted", res.Body.Message)

		empty := e.section(levels[1], year, db.AcademicTerm{})
		requireStatus(t, e.call(http.MethodDelete, sectionPath(utils.UUIDText(empty.ID)), nil), http.StatusOK)
		requireStatus(t, e.call(http.MethodGet, sectionPath(utils.UUIDText(empty.ID)), nil), http.StatusNotFound, constants.NotFound)
	})
}

func TestEnrollments(t *testing.T) {
	e := newTestEnv(t)
	year := e.year(3500)
	_, levels := e.program("year", 1)
	sectionA := e.section(levels[0], year, db.AcademicTerm{})
	sectionB := e.section(levels[0], year, db.AcademicTerm{})
	student := e.user(constants.RoleStudent)
	enrollPath := func(s db.Section) string { return sectionPath(utils.UUIDText(s.ID)) + "/enrollments" }

	today, err := e.q.InstitutionToday(t.Context())
	require.NoError(t, err)

	var enrolled enrollment
	t.Run("enroll defaults the date to today", func(t *testing.T) {
		res := e.call(http.MethodPost, enrollPath(sectionA), map[string]any{
			"student_id": utils.UUIDText(student.ID), "roll_number": " 7 ",
		})
		requireStatus(t, res, http.StatusCreated)
		enrolled = decodeData[enrollment](t, res)
		assert.Equal(t, "active", enrolled.Status)
		assert.Equal(t, utils.DateText(today), enrolled.EnrolledOn)
		require.NotNil(t, enrolled.RollNumber)
		assert.Equal(t, "7", *enrolled.RollNumber)
		assert.Nil(t, enrolled.EndedOn)
		assert.Equal(t, student.Email, enrolled.StudentEmail)
	})

	t.Run("refuses broken rules", func(t *testing.T) {
		other := e.user(constants.RoleStudent)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionA), map[string]any{"student_id": utils.UUIDText(student.ID)}),
			http.StatusConflict, constants.AlreadyEnrolled)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionB), map[string]any{"student_id": utils.UUIDText(student.ID)}),
			http.StatusConflict, constants.AlreadyEnrolled)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionA), map[string]any{"student_id": utils.UUIDText(other.ID), "roll_number": "7"}),
			http.StatusConflict, constants.AlreadyExists)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionA), map[string]any{"student_id": utils.UUIDText(e.user(constants.RoleTeacher).ID)}),
			http.StatusBadRequest, constants.NotAStudent)
		requireStatus(t, e.call(http.MethodPost, sectionPath(missingID)+"/enrollments", map[string]any{"student_id": utils.UUIDText(other.ID)}),
			http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionA), map[string]any{"student_id": utils.UUIDText(other.ID), "enrolled_on": "2026-02-30"}),
			http.StatusBadRequest, constants.ValidationFailed)
	})

	t.Run("a full section takes no one", func(t *testing.T) {
		_, err := e.q.UpdateSection(t.Context(), db.UpdateSectionParams{ID: sectionB.ID, Name: sectionB.Name, Capacity: int4(1)})
		require.NoError(t, err)
		first, second := e.user(constants.RoleStudent), e.user(constants.RoleStudent)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionB), map[string]any{"student_id": utils.UUIDText(first.ID)}), http.StatusCreated)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionB), map[string]any{"student_id": utils.UUIDText(second.ID)}),
			http.StatusConflict, constants.SectionFull)
	})

	enrollmentPath := "/admin/enrollments/" + enrolled.ID
	t.Run("ending and reactivating", func(t *testing.T) {
		res := e.call(http.MethodPut, enrollmentPath, map[string]any{"status": "withdrawn", "roll_number": "7"})
		requireStatus(t, res, http.StatusOK)
		got := decodeData[enrollment](t, res)
		assert.Equal(t, "withdrawn", got.Status)
		require.NotNil(t, got.EndedOn)
		assert.Equal(t, utils.DateText(today), *got.EndedOn)

		res = e.call(http.MethodPut, enrollmentPath, map[string]any{"status": "transferred"})
		requireStatus(t, res, http.StatusOK)
		got = decodeData[enrollment](t, res)
		assert.Equal(t, utils.DateText(today), *got.EndedOn, "keeps the date it ended")
		assert.Nil(t, got.RollNumber, "leaving the roll number out clears it")

		requireStatus(t, e.call(http.MethodPut, enrollmentPath, map[string]any{"status": "active", "ended_on": "3500-06-01"}),
			http.StatusBadRequest, constants.InvalidDates)
		requireStatus(t, e.call(http.MethodPut, enrollmentPath, map[string]any{"status": "completed", "ended_on": "2000-01-01"}),
			http.StatusBadRequest, constants.InvalidDates)

		// Withdrawn from A, the student can now join B, the same program and year.
		_, err := e.q.UpdateSection(t.Context(), db.UpdateSectionParams{ID: sectionB.ID, Name: sectionB.Name})
		require.NoError(t, err)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionB), map[string]any{"student_id": utils.UUIDText(student.ID)}), http.StatusCreated)
		requireStatus(t, e.call(http.MethodPut, enrollmentPath, map[string]any{"status": "active"}),
			http.StatusConflict, constants.AlreadyEnrolled)
	})

	t.Run("reactivating into a full section is refused", func(t *testing.T) {
		withdrawn := e.user(constants.RoleStudent)
		res := e.call(http.MethodPost, enrollPath(sectionA), map[string]any{"student_id": utils.UUIDText(withdrawn.ID)})
		requireStatus(t, res, http.StatusCreated)
		path := "/admin/enrollments/" + decodeData[enrollment](t, res).ID
		requireStatus(t, e.call(http.MethodPut, path, map[string]any{"status": "withdrawn"}), http.StatusOK)

		_, err := e.q.UpdateSection(t.Context(), db.UpdateSectionParams{ID: sectionA.ID, Name: sectionA.Name, Capacity: int4(1)})
		require.NoError(t, err)
		requireStatus(t, e.call(http.MethodPost, enrollPath(sectionA), map[string]any{"student_id": utils.UUIDText(e.user(constants.RoleStudent).ID)}), http.StatusCreated)
		requireStatus(t, e.call(http.MethodPut, path, map[string]any{"status": "active"}), http.StatusConflict, constants.SectionFull)
	})

	t.Run("list, filtered by status", func(t *testing.T) {
		res := e.call(http.MethodGet, enrollPath(sectionA), nil)
		requireStatus(t, res, http.StatusOK)
		all := decodeData[[]enrollment](t, res)
		require.Len(t, all, 3)
		assert.Equal(t, "active", all[0].Status, "active students come first")

		res = e.call(http.MethodGet, enrollPath(sectionA)+"?status=active", nil)
		requireStatus(t, res, http.StatusOK)
		assert.Len(t, decodeData[[]enrollment](t, res), 1)

		requireStatus(t, e.call(http.MethodGet, enrollPath(sectionA)+"?status=gone", nil), http.StatusBadRequest, constants.InvalidQueryParam)
		requireStatus(t, e.call(http.MethodGet, sectionPath(missingID)+"/enrollments", nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPut, "/admin/enrollments/"+missingID, map[string]any{"status": "completed"}), http.StatusNotFound, constants.NotFound)
	})
}

func TestTeachingReads(t *testing.T) {
	e := newTestEnv(t)
	year := e.year(3600)
	_, levels := e.program("term", 1)
	term := e.term(year, 1)
	section := e.section(levels[0], year, term)
	subject := e.subject()
	course, err := e.q.CreateCourse(t.Context(), db.CreateCourseParams{SectionID: section.ID, SubjectID: subject.ID})
	require.NoError(t, err)

	teacher := e.user(constants.RoleTeacher)
	classTeacher := e.user(constants.RoleTeacher)
	stranger := e.user(constants.RoleTeacher)
	student := e.user(constants.RoleStudent)
	outsider := e.user(constants.RoleStudent)

	require.NoError(t, e.q.InsertCourseTeachers(t.Context(), db.InsertCourseTeachersParams{
		CourseID: course.ID, TeacherIds: []pgUUID{teacher.ID}, IsLeads: []bool{true},
	}))
	_, err = e.q.UpdateSection(t.Context(), db.UpdateSectionParams{ID: section.ID, Name: section.Name, ClassTeacherID: classTeacher.ID})
	require.NoError(t, err)
	_, err = e.q.CreateEnrollment(t.Context(), db.CreateEnrollmentParams{
		StudentID: student.ID, SectionID: section.ID, RollNumber: text("1"), EnrolledOn: year.StartsOn,
	})
	require.NoError(t, err)

	t.Run("a teacher lists their courses", func(t *testing.T) {
		res := e.call(http.MethodGet, "/teacher/courses?academic_year_id="+utils.UUIDText(year.ID), nil, teacher)
		requireStatus(t, res, http.StatusOK)
		items := decodeData[[]teacherCourse](t, res)
		require.Len(t, items, 1)
		assert.Equal(t, utils.UUIDText(course.ID), items[0].ID)
		assert.True(t, items[0].IsLead)
		require.NotNil(t, items[0].AcademicTerm)
		assert.Equal(t, term.Name, items[0].AcademicTerm.Name)
		assert.Equal(t, int32(1), items[0].StudentCount)

		res = e.call(http.MethodGet, "/teacher/courses?academic_year_id="+utils.UUIDText(year.ID), nil, stranger)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[[]teacherCourse](t, res))
	})

	t.Run("without a year, the current one is used", func(t *testing.T) {
		require.NoError(t, e.q.ClearCurrentAcademicYear(t.Context(), year.ID))
		_, err := e.q.SetCurrentAcademicYear(t.Context(), year.ID)
		require.NoError(t, err)
		res := e.call(http.MethodGet, "/teacher/courses", nil, teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Len(t, decodeData[[]teacherCourse](t, res), 1)

		other := e.year(3601)
		require.NoError(t, e.q.ClearCurrentAcademicYear(t.Context(), other.ID))
		_, err = e.q.SetCurrentAcademicYear(t.Context(), other.ID)
		require.NoError(t, err)
		res = e.call(http.MethodGet, "/teacher/courses", nil, teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[[]teacherCourse](t, res))
	})

	rosterPath := "/teacher/courses/" + utils.UUIDText(course.ID) + "/students"
	t.Run("the course's teachers see its students; others get a 404", func(t *testing.T) {
		for _, who := range []db.User{teacher, classTeacher} {
			res := e.call(http.MethodGet, rosterPath, nil, who)
			requireStatus(t, res, http.StatusOK)
			items := decodeData[[]courseStudent](t, res)
			require.Len(t, items, 1)
			assert.Equal(t, utils.UUIDText(student.ID), items[0].StudentID)
			assert.NotContains(t, res.Raw, student.Email, "teachers don't get students' emails")
		}
		requireStatus(t, e.call(http.MethodGet, rosterPath, nil, stranger), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodGet, "/teacher/courses/"+missingID+"/students", nil, teacher), http.StatusNotFound, constants.NotFound)
	})

	t.Run("a student lists their enrollments with courses and teachers", func(t *testing.T) {
		res := e.call(http.MethodGet, "/student/enrollments", nil, student)
		requireStatus(t, res, http.StatusOK)
		items := decodeData[[]studentEnrollment](t, res)
		require.Len(t, items, 1)
		got := items[0]
		assert.Equal(t, utils.UUIDText(section.ID), got.Section.ID)
		require.NotNil(t, got.ClassTeacher)
		assert.Equal(t, classTeacher.Name, *got.ClassTeacher)
		require.Len(t, got.Courses, 1)
		assert.Equal(t, subject.Code, got.Courses[0].Subject.Code)
		require.Len(t, got.Courses[0].Teachers, 1)
		assert.Equal(t, teacher.Name, got.Courses[0].Teachers[0].Name)

		res = e.call(http.MethodGet, "/student/enrollments", nil, outsider)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[[]studentEnrollment](t, res))
	})

	t.Run("authz course checks", func(t *testing.T) {
		ctx := t.Context()
		check := func(ok bool, err error) bool {
			require.NoError(t, err)
			return ok
		}
		assert.True(t, check(authz.CanTeachCourse(ctx, e.q, course.ID, teacher.ID)))
		assert.True(t, check(authz.CanTeachCourse(ctx, e.q, course.ID, classTeacher.ID)))
		assert.False(t, check(authz.CanTeachCourse(ctx, e.q, course.ID, stranger.ID)))
		assert.True(t, check(authz.IsEnrolledInCourse(ctx, e.q, course.ID, student.ID)))
		assert.False(t, check(authz.IsEnrolledInCourse(ctx, e.q, course.ID, outsider.ID)))
	})
}

type pgUUID = pgtype.UUID

func int4(n int32) pgtype.Int4 { return pgtype.Int4{Int32: n, Valid: true} }

func text(s string) pgtype.Text { return pgtype.Text{String: s, Valid: true} }
