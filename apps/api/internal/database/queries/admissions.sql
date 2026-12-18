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

-- Applications, from the applicant's side. Every query takes the applicant, so
-- someone else's application is simply not found.

-- A shared lock: applying and saving can run side by side, but not alongside
-- the admin form editor, which takes the round FOR UPDATE.
-- name: GetAdmissionRoundForShare :one
SELECT * FROM admission_rounds
WHERE id = $1
FOR SHARE;

-- name: GetApplicantRoundApplication :one
SELECT * FROM applications
WHERE round_id = @round_id AND applicant_id = @applicant_id;

-- name: InsertApplication :one
INSERT INTO applications (round_id, applicant_id)
VALUES (@round_id, @applicant_id)
ON CONFLICT ON CONSTRAINT applications_once_per_round DO NOTHING
RETURNING *;

-- name: GetApplicantApplicationRoundID :one
SELECT round_id FROM applications
WHERE id = @id AND applicant_id = @applicant_id;

-- name: LockApplicantApplication :one
SELECT * FROM applications
WHERE id = @id AND applicant_id = @applicant_id
FOR UPDATE;

-- The applicant's applications, newest first, at most 50: nobody applies to
-- that many rounds.
-- name: ListApplicantApplications :many
SELECT
  a.id,
  a.status,
  a.student_name,
  a.submitted_at,
  a.decided_at,
  a.updated_at,
  r.id AS round_id,
  r.title AS round_title,
  r.published_at AS round_published_at,
  r.opens_on,
  r.closes_on,
  p.name AS program_name,
  l.name AS level_name,
  y.name AS academic_year_name,
  t.name AS academic_term_name
FROM applications a
JOIN admission_rounds r ON r.id = a.round_id
JOIN program_levels l ON l.id = r.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = r.academic_year_id
LEFT JOIN academic_terms t ON t.id = r.academic_term_id
WHERE a.applicant_id = @applicant_id
ORDER BY a.created_at DESC, a.id
LIMIT 50;

-- name: GetApplicantApplicationView :one
SELECT
  a.id,
  a.status,
  a.student_name,
  a.submitted_at,
  a.decided_at,
  a.updated_at,
  r.id AS round_id,
  r.title AS round_title,
  r.published_at AS round_published_at,
  r.opens_on,
  r.closes_on,
  p.name AS program_name,
  l.name AS level_name,
  y.name AS academic_year_name,
  t.name AS academic_term_name,
  a.date_of_birth,
  a.guardian_name,
  a.guardian_phone,
  a.address,
  a.answers
FROM applications a
JOIN admission_rounds r ON r.id = a.round_id
JOIN program_levels l ON l.id = r.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = r.academic_year_id
LEFT JOIN academic_terms t ON t.id = r.academic_term_id
WHERE a.id = @id AND a.applicant_id = @applicant_id;

-- Notes are for staff, so the applicant never gets them.
-- name: ListApplicantApplicationEvents :many
SELECT action, created_at
FROM application_events
WHERE application_id = $1 AND action <> 'note'
ORDER BY created_at, id;

-- name: SaveApplicationDraft :exec
UPDATE applications SET
  student_name   = @student_name,
  date_of_birth  = @date_of_birth,
  guardian_name  = @guardian_name,
  guardian_phone = @guardian_phone,
  address        = @address,
  answers        = @answers
WHERE id = @id;

-- name: SubmitApplication :exec
UPDATE applications SET
  status       = 'submitted',
  submitted_at = NOW(),
  answers      = @answers
WHERE id = @id;

-- name: WithdrawApplication :exec
UPDATE applications SET status = 'withdrawn'
WHERE id = $1;

-- name: DeleteApplication :exec
DELETE FROM applications WHERE id = $1;

-- clock_timestamp, not NOW(): two steps in one transaction still come out in
-- the order they happened.
-- name: InsertApplicationEvent :exec
INSERT INTO application_events (application_id, actor_id, action, created_at)
VALUES (@application_id, @actor_id, @action, clock_timestamp());

-- name: GetRoundDocument :one
SELECT id, round_id, name, required
FROM admission_round_documents
WHERE id = @id AND round_id = @round_id;

-- The files uploaded to an application, by the round document they are for.
-- name: ListApplicationDocuments :many
SELECT round_document_id, file_name, content_type, size_bytes, uploaded_at
FROM application_documents
WHERE application_id = $1;

-- name: GetApplicantApplicationDocument :one
SELECT d.storage_key, d.file_name, d.content_type
FROM application_documents d
JOIN applications a ON a.id = d.application_id
WHERE d.application_id = @application_id
  AND a.applicant_id = @applicant_id
  AND d.round_document_id = @round_document_id;

-- Saves the file for one of the round's documents, replacing the one there.
-- The replaced file is queued for deletion by a trigger.
-- name: UpsertApplicationDocument :exec
INSERT INTO application_documents (application_id, round_document_id, storage_key, file_name, content_type, size_bytes)
VALUES (@application_id, @round_document_id, @storage_key, @file_name, @content_type, @size_bytes)
ON CONFLICT (application_id, round_document_id) DO UPDATE
SET storage_key = EXCLUDED.storage_key,
    file_name = EXCLUDED.file_name,
    content_type = EXCLUDED.content_type,
    size_bytes = EXCLUDED.size_bytes,
    uploaded_at = NOW();

-- The file is queued for deletion by a trigger.
-- name: DeleteApplicationDocument :execrows
DELETE FROM application_documents
WHERE application_id = @application_id AND round_document_id = @round_document_id;

-- Staff review. Drafts are the applicant's own until submitted, so none of
-- these return them.

-- name: ListStaffApplications :many
SELECT
  a.id,
  a.status,
  a.student_name,
  a.submitted_at,
  a.decided_at,
  u.name AS applicant_name,
  u.email AS applicant_email,
  r.id AS round_id,
  r.title AS round_title
FROM applications a
JOIN users u ON u.id = a.applicant_id
JOIN admission_rounds r ON r.id = a.round_id
WHERE a.status <> 'draft'
  AND (sqlc.narg('round_id')::UUID IS NULL OR a.round_id = sqlc.narg('round_id')::UUID)
  AND (sqlc.narg('status')::TEXT IS NULL OR a.status = sqlc.narg('status')::TEXT)
ORDER BY a.submitted_at, a.id
LIMIT  sqlc.narg('limit')::INT
OFFSET sqlc.narg('offset')::INT;

-- name: CountStaffApplications :one
SELECT COUNT(*)
FROM applications a
WHERE a.status <> 'draft'
  AND (sqlc.narg('round_id')::UUID IS NULL OR a.round_id = sqlc.narg('round_id')::UUID)
  AND (sqlc.narg('status')::TEXT IS NULL OR a.status = sqlc.narg('status')::TEXT);

-- name: GetStaffApplicationView :one
SELECT
  a.id,
  a.status,
  a.student_name,
  a.date_of_birth,
  a.guardian_name,
  a.guardian_phone,
  a.address,
  a.answers,
  a.submitted_at,
  a.decided_at,
  a.updated_at,
  u.id AS applicant_id,
  u.name AS applicant_name,
  u.email AS applicant_email,
  r.id AS round_id,
  r.title AS round_title,
  r.seats AS round_seats,
  r.program_level_id,
  r.academic_year_id,
  r.academic_term_id,
  p.id AS program_id,
  p.name AS program_name,
  l.name AS level_name,
  y.name AS academic_year_name,
  t.name AS academic_term_name,
  (SELECT COUNT(*) FROM applications x WHERE x.round_id = r.id AND x.status = 'accepted')::INT AS round_accepted,
  e.id AS enrollment_id,
  s.id AS section_id,
  s.name AS section_name
FROM applications a
JOIN users u ON u.id = a.applicant_id
JOIN admission_rounds r ON r.id = a.round_id
JOIN program_levels l ON l.id = r.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = r.academic_year_id
LEFT JOIN academic_terms t ON t.id = r.academic_term_id
LEFT JOIN enrollments e ON e.id = a.enrollment_id
LEFT JOIN sections s ON s.id = e.section_id
WHERE a.id = $1 AND a.status <> 'draft';

-- Every step and note, with who did it; a deleted actor's name is null.
-- name: ListStaffApplicationEvents :many
SELECT ev.action, ev.note, ev.created_at, u.name AS actor_name
FROM application_events ev
LEFT JOIN users u ON u.id = ev.actor_id
WHERE ev.application_id = $1
ORDER BY ev.created_at, ev.id;

-- name: GetApplicationRoundID :one
SELECT round_id FROM applications
WHERE id = $1 AND status <> 'draft';

-- name: LockApplication :one
SELECT * FROM applications
WHERE id = $1
FOR UPDATE;

-- name: CountAcceptedApplications :one
SELECT COUNT(*)::INT FROM applications
WHERE round_id = $1 AND status = 'accepted';

-- decided_at is set by the final decisions only (applications_decided).
-- name: DecideApplication :exec
UPDATE applications SET
  status        = @status::TEXT,
  decided_at    = CASE WHEN @status::TEXT IN ('accepted', 'rejected') THEN NOW() END,
  enrollment_id = sqlc.narg('enrollment_id')::UUID
WHERE id = @id;

-- name: InsertStaffApplicationEvent :exec
INSERT INTO application_events (application_id, actor_id, action, note, created_at)
VALUES (@application_id, @actor_id, @action, sqlc.narg('note')::TEXT, clock_timestamp());

-- name: GetStaffApplicationDocument :one
SELECT d.storage_key
FROM application_documents d
JOIN applications a ON a.id = d.application_id
WHERE d.application_id = @application_id
  AND a.status <> 'draft'
  AND d.round_document_id = @round_document_id;

-- The first day of a section's period: its term's start, else its year's.
-- name: GetSectionStartsOn :one
SELECT COALESCE(t.starts_on, y.starts_on)::DATE AS starts_on
FROM sections s
JOIN academic_years y ON y.id = s.academic_year_id
LEFT JOIN academic_terms t ON t.id = s.academic_term_id
WHERE s.id = $1;
