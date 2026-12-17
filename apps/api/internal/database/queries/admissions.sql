-- Admission rounds. The list and the detail select the same columns, so one
-- Go conversion serves both. Applications are counted per status in one pass.

-- name: ListAdmissionRounds :many
SELECT
  r.id,
  r.title,
  r.description,
  r.opens_on,
  r.closes_on,
  r.seats,
  r.published_at,
  r.created_at,
  l.id AS program_level_id,
  l.name AS level_name,
  p.id AS program_id,
  p.name AS program_name,
  y.id AS academic_year_id,
  y.name AS academic_year_name,
  t.id AS academic_term_id,
  t.name AS academic_term_name,
  c.draft_count,
  c.submitted_count,
  c.shortlisted_count,
  c.waitlisted_count,
  c.accepted_count,
  c.rejected_count,
  c.withdrawn_count
FROM admission_rounds r
JOIN program_levels l ON l.id = r.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = r.academic_year_id
LEFT JOIN academic_terms t ON t.id = r.academic_term_id
CROSS JOIN LATERAL (
  SELECT
    COUNT(*) FILTER (WHERE a.status = 'draft')::INT AS draft_count,
    COUNT(*) FILTER (WHERE a.status = 'submitted')::INT AS submitted_count,
    COUNT(*) FILTER (WHERE a.status = 'shortlisted')::INT AS shortlisted_count,
    COUNT(*) FILTER (WHERE a.status = 'waitlisted')::INT AS waitlisted_count,
    COUNT(*) FILTER (WHERE a.status = 'accepted')::INT AS accepted_count,
    COUNT(*) FILTER (WHERE a.status = 'rejected')::INT AS rejected_count,
    COUNT(*) FILTER (WHERE a.status = 'withdrawn')::INT AS withdrawn_count
  FROM applications a
  WHERE a.round_id = r.id
) c
WHERE sqlc.narg('academic_year_id')::UUID IS NULL OR r.academic_year_id = sqlc.narg('academic_year_id')::UUID
ORDER BY r.opens_on DESC, lower(r.title), r.id
LIMIT  sqlc.narg('limit')::INT
OFFSET sqlc.narg('offset')::INT;

-- name: CountAdmissionRounds :one
SELECT COUNT(*)
FROM admission_rounds r
WHERE sqlc.narg('academic_year_id')::UUID IS NULL OR r.academic_year_id = sqlc.narg('academic_year_id')::UUID;

-- name: GetAdmissionRoundView :one
SELECT
  r.id,
  r.title,
  r.description,
  r.opens_on,
  r.closes_on,
  r.seats,
  r.published_at,
  r.created_at,
  l.id AS program_level_id,
  l.name AS level_name,
  p.id AS program_id,
  p.name AS program_name,
  y.id AS academic_year_id,
  y.name AS academic_year_name,
  t.id AS academic_term_id,
  t.name AS academic_term_name,
  c.draft_count,
  c.submitted_count,
  c.shortlisted_count,
  c.waitlisted_count,
  c.accepted_count,
  c.rejected_count,
  c.withdrawn_count
FROM admission_rounds r
JOIN program_levels l ON l.id = r.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = r.academic_year_id
LEFT JOIN academic_terms t ON t.id = r.academic_term_id
CROSS JOIN LATERAL (
  SELECT
    COUNT(*) FILTER (WHERE a.status = 'draft')::INT AS draft_count,
    COUNT(*) FILTER (WHERE a.status = 'submitted')::INT AS submitted_count,
    COUNT(*) FILTER (WHERE a.status = 'shortlisted')::INT AS shortlisted_count,
    COUNT(*) FILTER (WHERE a.status = 'waitlisted')::INT AS waitlisted_count,
    COUNT(*) FILTER (WHERE a.status = 'accepted')::INT AS accepted_count,
    COUNT(*) FILTER (WHERE a.status = 'rejected')::INT AS rejected_count,
    COUNT(*) FILTER (WHERE a.status = 'withdrawn')::INT AS withdrawn_count
  FROM applications a
  WHERE a.round_id = r.id
) c
WHERE r.id = $1;

-- name: GetAdmissionRoundForUpdate :one
SELECT * FROM admission_rounds
WHERE id = $1
FOR UPDATE;

-- name: CountRoundApplications :one
SELECT
  COUNT(*)::INT AS total,
  COUNT(*) FILTER (WHERE status <> 'draft')::INT AS beyond_draft
FROM applications
WHERE round_id = $1;

-- name: CreateAdmissionRound :one
INSERT INTO admission_rounds (
  program_level_id, academic_year_id, academic_term_id, title, description,
  opens_on, closes_on, seats, created_by
) VALUES (
  @program_level_id, @academic_year_id, @academic_term_id, @title, @description,
  @opens_on, @closes_on, @seats, @created_by
)
RETURNING id;

-- name: UpdateAdmissionRound :exec
UPDATE admission_rounds SET
  program_level_id = @program_level_id,
  academic_year_id = @academic_year_id,
  academic_term_id = @academic_term_id,
  title            = @title,
  description      = @description,
  opens_on         = @opens_on,
  closes_on        = @closes_on,
  seats            = @seats
WHERE id = @id;

-- name: DeleteAdmissionRound :execrows
DELETE FROM admission_rounds WHERE id = $1;

-- name: PublishAdmissionRound :exec
UPDATE admission_rounds SET published_at = COALESCE(published_at, NOW())
WHERE id = $1;

-- name: UnpublishAdmissionRound :exec
UPDATE admission_rounds SET published_at = NULL
WHERE id = $1;

-- name: ListRoundFields :many
SELECT id, round_id, position, label, help, kind, options, required
FROM admission_round_fields
WHERE round_id = $1
ORDER BY position;

-- name: ListRoundDocuments :many
SELECT id, round_id, position, name, help, required
FROM admission_round_documents
WHERE round_id = $1
ORDER BY position;

-- name: DeleteRoundFieldsExcept :exec
DELETE FROM admission_round_fields
WHERE round_id = @round_id AND id <> ALL(@keep_ids::UUID[]);

-- name: UpdateRoundField :execrows
UPDATE admission_round_fields SET
  position = @position,
  label    = @label,
  help     = @help,
  kind     = @kind,
  options  = @options,
  required = @required
WHERE id = @id AND round_id = @round_id;

-- name: InsertRoundField :exec
INSERT INTO admission_round_fields (round_id, position, label, help, kind, options, required)
VALUES (@round_id, @position, @label, @help, @kind, @options, @required);

-- name: DeleteRoundDocumentsExcept :exec
DELETE FROM admission_round_documents
WHERE round_id = @round_id AND id <> ALL(@keep_ids::UUID[]);

-- name: UpdateRoundDocument :execrows
UPDATE admission_round_documents SET
  position = @position,
  name     = @name,
  help     = @help,
  required = @required
WHERE id = @id AND round_id = @round_id;

-- name: InsertRoundDocument :exec
INSERT INTO admission_round_documents (round_id, position, name, help, required)
VALUES (@round_id, @position, @name, @help, @required);

-- The public list: published rounds that haven't closed, at most 100.
-- name: ListPublicAdmissionRounds :many
SELECT
  r.id,
  r.title,
  r.description,
  r.opens_on,
  r.closes_on,
  r.seats,
  p.name AS program_name,
  l.name AS level_name,
  y.name AS academic_year_name,
  t.name AS academic_term_name
FROM admission_rounds r
JOIN program_levels l ON l.id = r.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = r.academic_year_id
LEFT JOIN academic_terms t ON t.id = r.academic_term_id
WHERE r.published_at IS NOT NULL AND r.closes_on >= @today::DATE
ORDER BY r.opens_on, lower(r.title), r.id
LIMIT 100;

-- name: GetPublicAdmissionRound :one
SELECT
  r.id,
  r.title,
  r.description,
  r.opens_on,
  r.closes_on,
  r.seats,
  p.name AS program_name,
  l.name AS level_name,
  y.name AS academic_year_name,
  t.name AS academic_term_name
FROM admission_rounds r
JOIN program_levels l ON l.id = r.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = r.academic_year_id
LEFT JOIN academic_terms t ON t.id = r.academic_term_id
WHERE r.id = @id AND r.published_at IS NOT NULL AND r.closes_on >= @today::DATE;
