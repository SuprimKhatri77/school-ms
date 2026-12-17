-- name: ListPrograms :many
SELECT
  p.*,
  (SELECT COUNT(*) FROM program_levels l WHERE l.program_id = p.id)::INT AS level_count
FROM programs p
ORDER BY p.is_active DESC, p.name, p.id;

-- name: GetProgram :one
SELECT * FROM programs
WHERE id = $1;

-- name: GetProgramForUpdate :one
SELECT * FROM programs
WHERE id = $1
FOR UPDATE;

-- name: CreateProgram :one
INSERT INTO programs (code, name, description, advances_by, is_active)
VALUES (@code, @name, @description, @advances_by, @is_active)
RETURNING *;

-- name: UpdateProgram :one
UPDATE programs
SET
  code        = @code,
  name        = @name,
  description = @description,
  advances_by = @advances_by,
  is_active   = @is_active
WHERE id = @id
RETURNING *;

-- name: DeleteProgram :execrows
DELETE FROM programs
WHERE id = $1;

-- name: ListProgramLevels :many
SELECT * FROM program_levels
WHERE program_id = $1
ORDER BY position;

-- name: GetProgramLevel :one
SELECT * FROM program_levels
WHERE id = $1;

-- name: DeleteProgramLevelsExcept :execrows
DELETE FROM program_levels
WHERE program_id = @program_id
  AND NOT (id = ANY (@keep_ids::UUID[]));

-- Moves every level of the program out of the way before a reorder: positions
-- past any real one and names to the level's own ID, so setting the final
-- positions and names one by one can't collide with a value still in use (two
-- levels swapping names, say). The caller then sets every remaining level.
-- name: ParkProgramLevels :exec
UPDATE program_levels
SET position = position + 10000, name = id::TEXT
WHERE program_id = $1;

-- name: CreateProgramLevel :one
INSERT INTO program_levels (program_id, position, name)
VALUES (@program_id, @position, @name)
RETURNING *;

-- name: UpdateProgramLevel :one
UPDATE program_levels
SET position = @position, name = @name
WHERE id = @id AND program_id = @program_id
RETURNING *;

-- name: ListProgramCurriculum :many
SELECT
  cs.program_level_id,
  cs.is_elective,
  s.id AS subject_id,
  s.code AS subject_code,
  s.name AS subject_name,
  s.credit_hours
FROM curriculum_subjects cs
JOIN program_levels l ON l.id = cs.program_level_id
JOIN subjects s ON s.id = cs.subject_id
WHERE l.program_id = $1
ORDER BY l.position, s.code;

-- name: DeleteCurriculumSubjects :exec
DELETE FROM curriculum_subjects
WHERE program_level_id = $1;

-- The two arrays are read in step: the nth subject gets the nth flag.
-- name: InsertCurriculumSubjects :exec
INSERT INTO curriculum_subjects (program_level_id, subject_id, is_elective)
SELECT @program_level_id, unnest(@subject_ids::UUID[]), unnest(@is_electives::BOOLEAN[]);
