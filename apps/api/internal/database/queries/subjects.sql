-- name: ListSubjects :many
SELECT * FROM subjects
WHERE
  (
    sqlc.narg('q')::TEXT IS NULL
    OR code ILIKE '%' || sqlc.narg('q')::TEXT || '%'
    OR name ILIKE '%' || sqlc.narg('q')::TEXT || '%'
  )
  AND (sqlc.narg('is_active')::BOOLEAN IS NULL OR is_active = sqlc.narg('is_active')::BOOLEAN)
ORDER BY code
LIMIT  sqlc.narg('limit')::INT
OFFSET sqlc.narg('offset')::INT;

-- name: CountSubjects :one
SELECT COUNT(*) FROM subjects
WHERE
  (
    sqlc.narg('q')::TEXT IS NULL
    OR code ILIKE '%' || sqlc.narg('q')::TEXT || '%'
    OR name ILIKE '%' || sqlc.narg('q')::TEXT || '%'
  )
  AND (sqlc.narg('is_active')::BOOLEAN IS NULL OR is_active = sqlc.narg('is_active')::BOOLEAN);

-- name: GetSubject :one
SELECT * FROM subjects
WHERE id = $1;

-- name: CountSubjectsByID :one
SELECT COUNT(*) FROM subjects
WHERE id = ANY (@ids::UUID[]);

-- name: CreateSubject :one
INSERT INTO subjects (code, name, description, credit_hours, is_active)
VALUES (@code, @name, @description, @credit_hours, @is_active)
RETURNING *;

-- name: UpdateSubject :one
UPDATE subjects
SET
  code         = @code,
  name         = @name,
  description  = @description,
  credit_hours = @credit_hours,
  is_active    = @is_active
WHERE id = @id
RETURNING *;

-- name: DeleteSubject :execrows
DELETE FROM subjects
WHERE id = $1;
