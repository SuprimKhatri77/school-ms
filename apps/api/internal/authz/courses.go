package authz

import (
	"context"

	"github.com/jackc/pgx/v5/pgtype"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// CourseQuerier is what the course checks need; *db.Queries implements it.
type CourseQuerier interface {
	TeacherTeachesCourse(ctx context.Context, arg db.TeacherTeachesCourseParams) (bool, error)
	IsClassTeacherOfCourse(ctx context.Context, arg db.IsClassTeacherOfCourseParams) (bool, error)
	StudentEnrolledInCourse(ctx context.Context, arg db.StudentEnrolledInCourseParams) (bool, error)
}

// CanTeachCourse reports whether the user may act as the course's teacher: they
// teach it, or they are the class teacher of its section. Holding the teacher
// role isn't enough on its own; every teacher sees only their own courses.
func CanTeachCourse(ctx context.Context, q CourseQuerier, courseID, userID pgtype.UUID) (bool, error) {
	teaches, err := q.TeacherTeachesCourse(ctx, db.TeacherTeachesCourseParams{CourseID: courseID, TeacherID: userID})
	if err != nil || teaches {
		return teaches, err
	}
	return q.IsClassTeacherOfCourse(ctx, db.IsClassTeacherOfCourseParams{CourseID: courseID, UserID: userID})
}

// IsEnrolledInCourse reports whether the student is actively enrolled in the
// course's section, so may see its assignments, results and the like.
func IsEnrolledInCourse(ctx context.Context, q CourseQuerier, courseID, studentID pgtype.UUID) (bool, error) {
	return q.StudentEnrolledInCourse(ctx, db.StudentEnrolledInCourseParams{CourseID: courseID, StudentID: studentID})
}
