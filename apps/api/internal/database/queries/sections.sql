-- name: ListSections :many
SELECT
  s.id,
  s.name,
  s.capacity,
  s.created_at,
  l.id AS program_level_id,
  l.name AS level_name,
  l.position AS level_position,
  p.id AS program_id,
  p.code AS program_code,
  p.name AS program_name,
  y.id AS academic_year_id,
  y.name AS academic_year_name,
  t.id AS academic_term_id,
  t.name AS academic_term_name,
  s.class_teacher_id,
  u.name AS class_teacher_name,
  (SELECT COUNT(*) FROM enrollments e WHERE e.section_id = s.id AND e.status = 'active')::INT AS student_count,
  (SELECT COUNT(*) FROM courses c WHERE c.section_id = s.id)::INT AS course_count
FROM sections s
JOIN program_levels l ON l.id = s.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = s.academic_year_id
LEFT JOIN academic_terms t ON t.id = s.academic_term_id
LEFT JOIN users u ON u.id = s.class_teacher_id
WHERE
  (sqlc.narg('academic_year_id')::UUID IS NULL OR s.academic_year_id = sqlc.narg('academic_year_id')::UUID)
  AND (sqlc.narg('academic_term_id')::UUID IS NULL OR s.academic_term_id = sqlc.narg('academic_term_id')::UUID)
  AND (sqlc.narg('program_id')::UUID IS NULL OR l.program_id = sqlc.narg('program_id')::UUID)
  AND (sqlc.narg('program_level_id')::UUID IS NULL OR s.program_level_id = sqlc.narg('program_level_id')::UUID)
ORDER BY y.starts_on DESC, p.code, l.position, t.starts_on NULLS FIRST, lower(s.name), s.id
LIMIT  sqlc.narg('limit')::INT
OFFSET sqlc.narg('offset')::INT;

-- name: CountSections :one
SELECT COUNT(*)
FROM sections s
JOIN program_levels l ON l.id = s.program_level_id
WHERE
  (sqlc.narg('academic_year_id')::UUID IS NULL OR s.academic_year_id = sqlc.narg('academic_year_id')::UUID)
  AND (sqlc.narg('academic_term_id')::UUID IS NULL OR s.academic_term_id = sqlc.narg('academic_term_id')::UUID)
  AND (sqlc.narg('program_id')::UUID IS NULL OR l.program_id = sqlc.narg('program_id')::UUID)
  AND (sqlc.narg('program_level_id')::UUID IS NULL OR s.program_level_id = sqlc.narg('program_level_id')::UUID);

-- name: GetSectionInfo :one
SELECT
  s.id,
  s.name,
  s.capacity,
  s.created_at,
  l.id AS program_level_id,
  l.name AS level_name,
  l.position AS level_position,
  p.id AS program_id,
  p.code AS program_code,
  p.name AS program_name,
  y.id AS academic_year_id,
  y.name AS academic_year_name,
  t.id AS academic_term_id,
  t.name AS academic_term_name,
  s.class_teacher_id,
  u.name AS class_teacher_name,
  (SELECT COUNT(*) FROM enrollments e WHERE e.section_id = s.id AND e.status = 'active')::INT AS student_count,
  (SELECT COUNT(*) FROM courses c WHERE c.section_id = s.id)::INT AS course_count
FROM sections s
JOIN program_levels l ON l.id = s.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = s.academic_year_id
LEFT JOIN academic_terms t ON t.id = s.academic_term_id
LEFT JOIN users u ON u.id = s.class_teacher_id
WHERE s.id = $1;

-- name: GetSectionForUpdate :one
SELECT * FROM sections
WHERE id = $1
FOR UPDATE;

-- name: CreateSection :one
INSERT INTO sections (program_level_id, academic_year_id, academic_term_id, name, class_teacher_id, capacity)
VALUES (@program_level_id, @academic_year_id, @academic_term_id, @name, @class_teacher_id, @capacity)
RETURNING *;

-- name: UpdateSection :one
UPDATE sections
SET name = @name, class_teacher_id = @class_teacher_id, capacity = @capacity
WHERE id = @id
RETURNING *;

-- name: DeleteSection :execrows
DELETE FROM sections
WHERE id = $1;

-- name: CreateCoursesFromCurriculum :exec
INSERT INTO courses (section_id, subject_id)
SELECT @section_id, cs.subject_id
FROM curriculum_subjects cs
WHERE cs.program_level_id = @program_level_id;

-- name: GetCourse :one
SELECT * FROM courses
WHERE id = $1;

-- name: GetCourseForUpdate :one
SELECT * FROM courses
WHERE id = $1
FOR UPDATE;

-- name: CreateCourse :one
INSERT INTO courses (section_id, subject_id)
VALUES (@section_id, @subject_id)
RETURNING *;

-- name: DeleteCourse :execrows
DELETE FROM courses
WHERE id = $1;

-- name: ListCoursesBySections :many
SELECT
  c.id,
  c.section_id,
  s.id AS subject_id,
  s.code AS subject_code,
  s.name AS subject_name,
  s.credit_hours
FROM courses c
JOIN subjects s ON s.id = c.subject_id
WHERE c.section_id = ANY (@section_ids::UUID[])
ORDER BY c.section_id, s.code;

-- name: ListCourseTeachersBySections :many
SELECT
  ct.course_id,
  ct.teacher_id,
  ct.is_lead,
  u.name AS teacher_name
FROM course_teachers ct
JOIN courses c ON c.id = ct.course_id
JOIN users u ON u.id = ct.teacher_id
WHERE c.section_id = ANY (@section_ids::UUID[])
ORDER BY ct.course_id, ct.is_lead DESC, u.name;

-- name: DeleteCourseTeachers :exec
DELETE FROM course_teachers
WHERE course_id = $1;

-- The two arrays are read in step: the nth teacher gets the nth flag.
-- name: InsertCourseTeachers :exec
INSERT INTO course_teachers (course_id, teacher_id, is_lead)
SELECT @course_id, unnest(@teacher_ids::UUID[]), unnest(@is_leads::BOOLEAN[]);

-- Locks the users so a role revoked concurrently can't slip in between this
-- check and the assignment that relies on it.
-- name: GetUserRolesForShare :many
SELECT id, roles FROM users
WHERE id = ANY (@ids::UUID[])
FOR SHARE;
