-- name: ListTeacherCourses :many
SELECT
  c.id,
  ct.is_lead,
  sub.id AS subject_id,
  sub.code AS subject_code,
  sub.name AS subject_name,
  s.id AS section_id,
  s.name AS section_name,
  l.name AS level_name,
  p.id AS program_id,
  p.name AS program_name,
  y.id AS academic_year_id,
  y.name AS academic_year_name,
  t.id AS academic_term_id,
  t.name AS academic_term_name,
  (SELECT COUNT(*) FROM enrollments e WHERE e.section_id = s.id AND e.status = 'active')::INT AS student_count
FROM course_teachers ct
JOIN courses c ON c.id = ct.course_id
JOIN subjects sub ON sub.id = c.subject_id
JOIN sections s ON s.id = c.section_id
JOIN program_levels l ON l.id = s.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = s.academic_year_id
LEFT JOIN academic_terms t ON t.id = s.academic_term_id
WHERE ct.teacher_id = @teacher_id
  AND (sqlc.narg('academic_year_id')::UUID IS NULL OR s.academic_year_id = sqlc.narg('academic_year_id')::UUID)
ORDER BY y.starts_on DESC, t.starts_on NULLS FIRST, p.name, l.position, lower(s.name), sub.code;

-- Active students of the course's section.
-- name: ListCourseStudents :many
SELECT
  e.id AS enrollment_id,
  e.student_id,
  u.name AS student_name,
  e.roll_number
FROM courses c
JOIN enrollments e ON e.section_id = c.section_id AND e.status = 'active'
JOIN users u ON u.id = e.student_id
WHERE c.id = $1
ORDER BY e.roll_number NULLS LAST, u.name, e.id;

-- name: TeacherTeachesCourse :one
SELECT EXISTS (
  SELECT 1 FROM course_teachers
  WHERE course_id = @course_id AND teacher_id = @teacher_id
);

-- name: IsClassTeacherOfCourse :one
SELECT EXISTS (
  SELECT 1 FROM courses c
  JOIN sections s ON s.id = c.section_id
  WHERE c.id = @course_id AND s.class_teacher_id = @user_id
);

-- name: StudentEnrolledInCourse :one
SELECT EXISTS (
  SELECT 1 FROM courses c
  JOIN enrollments e ON e.section_id = c.section_id
  WHERE c.id = @course_id AND e.student_id = @student_id AND e.status = 'active'
);

-- name: StudentEnrolledInSection :one
SELECT EXISTS (
  SELECT 1 FROM enrollments
  WHERE section_id = @section_id AND student_id = @student_id AND status = 'active'
);
