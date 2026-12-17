-- name: ListSectionEnrollments :many
SELECT
  e.id,
  e.section_id,
  e.student_id,
  u.name AS student_name,
  u.email AS student_email,
  e.status,
  e.roll_number,
  e.enrolled_on,
  e.ended_on
FROM enrollments e
JOIN users u ON u.id = e.student_id
WHERE e.section_id = @section_id
  AND (sqlc.narg('status')::TEXT IS NULL OR e.status = sqlc.narg('status')::TEXT)
ORDER BY e.status = 'active' DESC, e.roll_number NULLS LAST, u.name, e.id;

-- name: GetEnrollmentView :one
SELECT
  e.id,
  e.section_id,
  e.student_id,
  u.name AS student_name,
  u.email AS student_email,
  e.status,
  e.roll_number,
  e.enrolled_on,
  e.ended_on
FROM enrollments e
JOIN users u ON u.id = e.student_id
WHERE e.id = $1;

-- Today's date where the institution is, for defaults such as the day an
-- enrollment starts or ends. UTC until the institution's time zone is set.
-- name: InstitutionToday :one
SELECT (NOW() AT TIME ZONE COALESCE((SELECT timezone FROM institution), 'UTC'))::DATE AS today;

-- name: GetEnrollment :one
SELECT * FROM enrollments
WHERE id = $1;

-- name: GetEnrollmentForUpdate :one
SELECT * FROM enrollments
WHERE id = $1
FOR UPDATE;

-- name: CountActiveEnrollments :one
SELECT COUNT(*)::INT FROM enrollments
WHERE section_id = $1 AND status = 'active';

-- program_id, academic_year_id and academic_term_id are filled in from the
-- section by trg_enrollments_period, before NOT NULL is checked.
-- name: CreateEnrollment :one
INSERT INTO enrollments (student_id, section_id, roll_number, enrolled_on)
VALUES (@student_id, @section_id, @roll_number, @enrolled_on)
RETURNING *;

-- name: UpdateEnrollment :one
UPDATE enrollments
SET status = @status, roll_number = @roll_number, ended_on = @ended_on
WHERE id = @id
RETURNING *;

-- name: ListStudentEnrollments :many
SELECT
  e.id,
  e.status,
  e.roll_number,
  e.enrolled_on,
  e.ended_on,
  s.id AS section_id,
  s.name AS section_name,
  l.name AS level_name,
  p.id AS program_id,
  p.name AS program_name,
  y.id AS academic_year_id,
  y.name AS academic_year_name,
  y.is_current AS academic_year_is_current,
  t.id AS academic_term_id,
  t.name AS academic_term_name,
  u.name AS class_teacher_name
FROM enrollments e
JOIN sections s ON s.id = e.section_id
JOIN program_levels l ON l.id = s.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = s.academic_year_id
LEFT JOIN academic_terms t ON t.id = s.academic_term_id
LEFT JOIN users u ON u.id = s.class_teacher_id
WHERE e.student_id = $1
ORDER BY y.starts_on DESC, t.starts_on DESC NULLS LAST, e.enrolled_on DESC, e.id;
