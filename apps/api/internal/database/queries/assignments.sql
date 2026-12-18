-- Assignments. Due times are entered and shown in the school's time zone and
-- stored as instants: writes take a wall-clock time (*_local) and convert it
-- with school_instant; reads give it back with school_wall_time.

-- A course with what its page heading needs.
-- name: GetCourseOverview :one
SELECT
  c.id,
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
FROM courses c
JOIN subjects sub ON sub.id = c.subject_id
JOIN sections s ON s.id = c.section_id
JOIN program_levels l ON l.id = s.program_level_id
JOIN programs p ON p.id = l.program_id
JOIN academic_years y ON y.id = s.academic_year_id
LEFT JOIN academic_terms t ON t.id = s.academic_term_id
WHERE c.id = $1;

-- The course's assignments for its teachers, drafts included, latest due
-- first. Counts are of work handed in and of grades given and returned.
-- name: ListCourseAssignments :many
SELECT
  a.id,
  a.title,
  a.due_at,
  a.points,
  a.late_policy,
  a.published_at,
  (SELECT COUNT(*) FROM assignment_files f WHERE f.assignment_id = a.id)::INT AS file_count,
  (SELECT COUNT(*) FROM assignment_submissions sm WHERE sm.assignment_id = a.id AND sm.submitted_at IS NOT NULL)::INT AS submitted_count,
  (SELECT COUNT(*) FROM assignment_submissions sm WHERE sm.assignment_id = a.id AND sm.graded_at IS NOT NULL)::INT AS graded_count,
  (SELECT COUNT(*) FROM assignment_submissions sm WHERE sm.assignment_id = a.id AND sm.returned_at IS NOT NULL)::INT AS returned_count
FROM assignments a
WHERE a.course_id = $1
ORDER BY a.due_at DESC, a.created_at DESC, a.id;

-- One assignment, with its due time and late cutoff also as wall-clock times
-- in the school's time zone, for forms.
-- name: GetAssignment :one
SELECT
  a.id,
  a.course_id,
  a.title,
  a.instructions,
  a.due_at,
  school_wall_time(a.due_at) AS due_local,
  a.points,
  a.late_policy,
  a.late_penalty_percent,
  a.late_until,
  school_wall_time(a.late_until) AS late_until_local,
  a.published_at,
  a.created_at,
  a.updated_at,
  u.name AS created_by_name
FROM assignments a
LEFT JOIN users u ON u.id = a.created_by
WHERE a.id = $1;

-- Locks the assignment for a change, so a check made under the lock (no
-- submissions yet, the scores given) holds until the change commits. A
-- student handing work in locks it FOR SHARE.
-- name: LockAssignment :one
SELECT
  id, course_id, points, published_at, due_at, late_policy, late_penalty_percent, late_until, title,
  (CASE
    WHEN NOW() <= due_at THEN 'open'
    WHEN late_policy <> 'none' AND (late_until IS NULL OR NOW() <= late_until) THEN 'late'
    ELSE 'closed'
  END)::TEXT AS work_window
FROM assignments
WHERE id = $1
FOR UPDATE;

-- name: CreateAssignment :one
INSERT INTO assignments (
  course_id, title, instructions, due_at, points, late_policy, late_penalty_percent, late_until, created_by
)
VALUES (
  @course_id,
  @title,
  @instructions,
  school_instant(@due_local::TIMESTAMP),
  sqlc.narg('points')::INT,
  @late_policy,
  sqlc.narg('late_penalty_percent')::INT,
  school_instant(sqlc.narg('late_until_local')::TIMESTAMP),
  @created_by
)
RETURNING id;

-- name: UpdateAssignment :execrows
UPDATE assignments
SET title = @title,
    instructions = @instructions,
    due_at = school_instant(@due_local::TIMESTAMP),
    points = sqlc.narg('points')::INT,
    late_policy = @late_policy,
    late_penalty_percent = sqlc.narg('late_penalty_percent')::INT,
    late_until = school_instant(sqlc.narg('late_until_local')::TIMESTAMP)
WHERE id = @id;

-- name: SetAssignmentPublished :exec
UPDATE assignments
SET published_at = CASE WHEN @published::BOOLEAN THEN COALESCE(published_at, NOW()) END
WHERE id = @id;

-- name: DeleteAssignment :execrows
DELETE FROM assignments WHERE id = $1;

-- Any student's work on the assignment, handed in or not.
-- name: AssignmentHasSubmissions :one
SELECT EXISTS (SELECT 1 FROM assignment_submissions WHERE assignment_id = $1);

-- The highest score given on the assignment, or NULL if none.
-- name: MaxAssignmentScore :one
SELECT MAX(score)::NUMERIC AS max_score FROM assignment_submissions WHERE assignment_id = $1;

-- name: ListAssignmentFiles :many
SELECT id, file_name, content_type, size_bytes, uploaded_at
FROM assignment_files
WHERE assignment_id = $1
ORDER BY uploaded_at, id;

-- name: CountAssignmentFiles :one
SELECT COUNT(*)::INT FROM assignment_files WHERE assignment_id = $1;

-- name: InsertAssignmentFile :one
INSERT INTO assignment_files (assignment_id, storage_key, file_name, content_type, size_bytes, uploaded_by)
VALUES (@assignment_id, @storage_key, @file_name, @content_type, @size_bytes, @uploaded_by)
RETURNING id;

-- name: GetAssignmentFile :one
SELECT id, storage_key, file_name, content_type, size_bytes, uploaded_at
FROM assignment_files
WHERE id = @id AND assignment_id = @assignment_id;

-- name: DeleteAssignmentFile :execrows
DELETE FROM assignment_files WHERE id = @id AND assignment_id = @assignment_id;

-- Students. A student sees a course's published assignments while actively
-- enrolled in its section. window is when work can be handed in, by the
-- database's clock: 'open' until the due time, then 'late' while late work is
-- taken, then 'closed'.

-- The published assignments of the student's active enrollments, soonest due
-- first, with the state of their work on each.
-- name: ListStudentAssignments :many
SELECT
  a.id,
  a.title,
  a.due_at,
  a.points,
  a.late_policy,
  a.late_penalty_percent,
  a.late_until,
  c.id AS course_id,
  sub.code AS subject_code,
  sub.name AS subject_name,
  (CASE
    WHEN NOW() <= a.due_at THEN 'open'
    WHEN a.late_policy <> 'none' AND (a.late_until IS NULL OR NOW() <= a.late_until) THEN 'late'
    ELSE 'closed'
  END)::TEXT AS work_window,
  sm.id AS submission_id,
  sm.submitted_at,
  sm.returned_at,
  sm.score,
  -- Text or a file: a row with neither (graded missing work) isn't a draft.
  COALESCE(sm.body <> '' OR EXISTS (SELECT 1 FROM submission_files f WHERE f.submission_id = sm.id), FALSE)::BOOLEAN AS has_work
FROM enrollments e
JOIN courses c ON c.section_id = e.section_id
JOIN subjects sub ON sub.id = c.subject_id
JOIN assignments a ON a.course_id = c.id AND a.published_at IS NOT NULL
LEFT JOIN assignment_submissions sm ON sm.assignment_id = a.id AND sm.student_id = e.student_id
WHERE e.student_id = @student_id AND e.status = 'active'
ORDER BY a.due_at, a.id;

-- One published assignment of a course the student is actively enrolled in.
-- name: GetStudentAssignment :one
SELECT
  a.id,
  a.title,
  a.instructions,
  a.due_at,
  a.points,
  a.late_policy,
  a.late_penalty_percent,
  a.late_until,
  a.published_at,
  c.id AS course_id,
  sub.code AS subject_code,
  sub.name AS subject_name,
  (CASE
    WHEN NOW() <= a.due_at THEN 'open'
    WHEN a.late_policy <> 'none' AND (a.late_until IS NULL OR NOW() <= a.late_until) THEN 'late'
    ELSE 'closed'
  END)::TEXT AS work_window
FROM assignments a
JOIN courses c ON c.id = a.course_id
JOIN subjects sub ON sub.id = c.subject_id
WHERE a.id = @id
  AND a.published_at IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM enrollments e
    WHERE e.section_id = c.section_id AND e.student_id = @student_id AND e.status = 'active'
  );

-- GetStudentAssignment for a change to the student's work: the assignment is
-- locked FOR SHARE, so a teacher can't unpublish it, delete it or move its due
-- time until the change commits (they lock it FOR UPDATE). The window is by
-- the transaction's clock, the one submitted_at = NOW() uses.
-- name: LockStudentAssignment :one
SELECT
  a.id,
  a.due_at,
  (CASE
    WHEN NOW() <= a.due_at THEN 'open'
    WHEN a.late_policy <> 'none' AND (a.late_until IS NULL OR NOW() <= a.late_until) THEN 'late'
    ELSE 'closed'
  END)::TEXT AS work_window
FROM assignments a
JOIN courses c ON c.id = a.course_id
WHERE a.id = @id
  AND a.published_at IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM enrollments e
    WHERE e.section_id = c.section_id AND e.student_id = @student_id AND e.status = 'active'
  )
FOR SHARE OF a;

-- The student's work on the assignment.
-- name: GetSubmission :one
SELECT id, body, submitted_at, graded_at, returned_at, score, feedback, created_at, updated_at
FROM assignment_submissions
WHERE assignment_id = @assignment_id AND student_id = @student_id;

-- Creates the student's work on the assignment if it isn't there yet, and
-- locks it.
-- name: EnsureSubmission :exec
INSERT INTO assignment_submissions (assignment_id, student_id)
VALUES (@assignment_id, @student_id)
ON CONFLICT (assignment_id, student_id) DO NOTHING;

-- name: LockSubmission :one
SELECT id, body, submitted_at, graded_at, returned_at
FROM assignment_submissions
WHERE assignment_id = @assignment_id AND student_id = @student_id
FOR UPDATE;

-- name: SetSubmissionBody :exec
UPDATE assignment_submissions SET body = @body WHERE id = @id;

-- Hands the work in (now) or takes it back.
-- name: SetSubmitted :exec
UPDATE assignment_submissions
SET submitted_at = CASE WHEN @submitted::BOOLEAN THEN NOW() END
WHERE id = @id;

-- name: ListSubmissionFiles :many
SELECT id, file_name, content_type, size_bytes, uploaded_at
FROM submission_files
WHERE submission_id = $1
ORDER BY uploaded_at, id;

-- name: CountSubmissionFiles :one
SELECT COUNT(*)::INT FROM submission_files WHERE submission_id = $1;

-- name: InsertSubmissionFile :one
INSERT INTO submission_files (submission_id, storage_key, file_name, content_type, size_bytes)
VALUES (@submission_id, @storage_key, @file_name, @content_type, @size_bytes)
RETURNING id;

-- name: GetSubmissionFile :one
SELECT id, storage_key FROM submission_files WHERE id = @id AND submission_id = @submission_id;

-- name: DeleteSubmissionFile :execrows
DELETE FROM submission_files WHERE id = @id AND submission_id = @submission_id;

-- Grading. A teacher sees every active student of the course's section, and
-- anyone else who has work on the assignment (a student who has since left).

-- name: ListAssignmentWork :many
WITH a AS (
  SELECT a.id, c.section_id FROM assignments a JOIN courses c ON c.id = a.course_id WHERE a.id = @assignment_id
),
who AS (
  SELECT e.student_id FROM a JOIN enrollments e ON e.section_id = a.section_id AND e.status = 'active'
  UNION
  SELECT s.student_id FROM a JOIN assignment_submissions s ON s.assignment_id = a.id
)
SELECT
  u.id AS student_id,
  u.name AS student_name,
  e.roll_number,
  (e.id IS NOT NULL)::BOOLEAN AS enrolled,
  sm.id AS submission_id,
  sm.submitted_at,
  sm.score,
  sm.graded_at,
  sm.returned_at,
  sm.returned_score,
  (SELECT COUNT(*) FROM submission_files f WHERE f.submission_id = sm.id)::INT AS file_count
FROM who
CROSS JOIN a
JOIN users u ON u.id = who.student_id
LEFT JOIN enrollments e ON e.section_id = a.section_id AND e.student_id = u.id AND e.status = 'active'
LEFT JOIN assignment_submissions sm ON sm.assignment_id = a.id AND sm.student_id = u.id
ORDER BY e.roll_number NULLS LAST, u.name, u.id;

-- One student's work for the teacher, if they are (or were, with work) one of
-- the assignment's students.
-- name: GetStudentWork :one
SELECT
  u.id AS student_id,
  u.name AS student_name,
  e.roll_number,
  (e.id IS NOT NULL)::BOOLEAN AS enrolled,
  sm.id AS submission_id,
  sm.body,
  sm.submitted_at,
  sm.score,
  sm.feedback,
  sm.graded_at,
  g.name AS graded_by_name,
  sm.returned_at,
  sm.returned_score
FROM assignments a
JOIN courses c ON c.id = a.course_id
JOIN users u ON u.id = @student_id
LEFT JOIN enrollments e ON e.section_id = c.section_id AND e.student_id = u.id AND e.status = 'active'
LEFT JOIN assignment_submissions sm ON sm.assignment_id = a.id AND sm.student_id = u.id
LEFT JOIN users g ON g.id = sm.graded_by
WHERE a.id = @assignment_id
  AND (e.id IS NOT NULL OR sm.id IS NOT NULL);

-- Saves a grade. One already returned stays returned with the new score (the
-- student sees it at once); returned_score is updated by the caller's choice.
-- name: GradeSubmission :exec
UPDATE assignment_submissions
SET score = sqlc.narg('score')::NUMERIC,
    feedback = @feedback,
    graded_at = NOW(),
    graded_by = @graded_by,
    returned_score = CASE WHEN returned_at IS NOT NULL THEN sqlc.narg('score')::NUMERIC ELSE returned_score END
WHERE id = @id;

-- Returns graded work: the students can see it. Only the given students, or
-- every graded one when student_ids is NULL.
-- name: ReturnGradedWork :many
UPDATE assignment_submissions
SET returned_at = NOW(), returned_score = score
WHERE assignment_id = @assignment_id
  AND graded_at IS NOT NULL
  AND returned_at IS NULL
  AND (sqlc.narg('student_ids')::UUID[] IS NULL OR student_id = ANY (sqlc.narg('student_ids')::UUID[]))
RETURNING student_id, score;

-- The names and emails of the students to tell about their grades.
-- name: ListGradeRecipients :many
SELECT id, name, email FROM users WHERE id = ANY (@ids::UUID[]);
