-- name: ListAcademicYears :many
SELECT
  y.*,
  (SELECT COUNT(*) FROM academic_terms t WHERE t.academic_year_id = y.id)::INT AS term_count
FROM academic_years y
ORDER BY y.starts_on DESC;

-- name: GetAcademicYear :one
SELECT * FROM academic_years
WHERE id = $1;

-- name: GetCurrentAcademicYear :one
SELECT * FROM academic_years
WHERE is_current;

-- name: CreateAcademicYear :one
INSERT INTO academic_years (name, starts_on, ends_on)
VALUES (@name, @starts_on, @ends_on)
RETURNING *;

-- name: UpdateAcademicYear :one
UPDATE academic_years
SET name = @name, starts_on = @starts_on, ends_on = @ends_on
WHERE id = @id
RETURNING *;

-- name: DeleteAcademicYear :execrows
DELETE FROM academic_years
WHERE id = $1;

-- name: ClearCurrentAcademicYear :exec
UPDATE academic_years
SET is_current = FALSE
WHERE is_current AND id <> @keep_id;

-- name: SetCurrentAcademicYear :one
UPDATE academic_years
SET is_current = TRUE
WHERE id = @id
RETURNING *;

-- name: ListAcademicTerms :many
SELECT * FROM academic_terms
WHERE academic_year_id = $1
ORDER BY starts_on;

-- name: GetAcademicTerm :one
SELECT * FROM academic_terms
WHERE id = $1;

-- name: CreateAcademicTerm :one
INSERT INTO academic_terms (academic_year_id, name, starts_on, ends_on)
VALUES (@academic_year_id, @name, @starts_on, @ends_on)
RETURNING *;

-- name: UpdateAcademicTerm :one
UPDATE academic_terms
SET name = @name, starts_on = @starts_on, ends_on = @ends_on
WHERE id = @id
RETURNING *;

-- name: DeleteAcademicTerm :execrows
DELETE FROM academic_terms
WHERE id = $1;
