-- Assignments: a course's teachers set work, the section's students hand it in,
-- and the teachers grade it and return the grades.
--
--   assignment       instructions, files, a due time, points and a late policy
--   submission       one student's work on an assignment, and its grade
--
-- Who may do what (the course's teachers and its section's active students) is
-- checked by the API with authz.CanTeachCourse and authz.IsEnrolledInCourse.

-- The school's time zone; before the settings are saved, institution.timezone's
-- default, as the web app assumes too. Due times are entered and
-- shown in it: school_instant turns a wall-clock time there into an instant,
-- school_wall_time an instant into the wall-clock time there.
CREATE FUNCTION school_time_zone() RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT COALESCE((SELECT timezone FROM institution), 'Asia/Kathmandu')
$$;

CREATE FUNCTION school_instant(wall TIMESTAMP) RETURNS TIMESTAMPTZ LANGUAGE sql STABLE AS $$
  SELECT wall AT TIME ZONE school_time_zone()
$$;

CREATE FUNCTION school_wall_time(instant TIMESTAMPTZ) RETURNS TIMESTAMP LANGUAGE sql STABLE AS $$
  SELECT instant AT TIME ZONE school_time_zone()
$$;

-- A piece of work set for a course. Drafts are seen only by the course's
-- teachers; students see it once published_at is set.
--
-- due_at is an instant: the API takes a date and time in the school's time
-- zone. A submission is late when it was handed in after due_at, so moving
-- the due time later forgives work already handed in.
--
-- Late policy: 'none' takes nothing after due_at; 'accept' takes late work and
-- marks it late; 'penalty' also takes late_penalty_percent off its score.
-- late_until, when set, is when late work stops being taken.
CREATE TABLE assignments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id             UUID NOT NULL REFERENCES courses (id) ON DELETE RESTRICT,
  title                 TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  instructions          TEXT NOT NULL DEFAULT '' CHECK (char_length(instructions) <= 10000),
  due_at                TIMESTAMPTZ NOT NULL,
  -- NULL: not scored, feedback only.
  points                INT CHECK (points BETWEEN 1 AND 1000),
  late_policy           TEXT NOT NULL DEFAULT 'none' CHECK (late_policy IN ('none', 'accept', 'penalty')),
  late_penalty_percent  INT CHECK (late_penalty_percent BETWEEN 1 AND 100),
  late_until            TIMESTAMPTZ,
  published_at          TIMESTAMPTZ,
  created_by            UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT assignments_late_penalty CHECK ((late_policy = 'penalty') = (late_penalty_percent IS NOT NULL)),
  CONSTRAINT assignments_penalty_needs_points CHECK (late_policy <> 'penalty' OR points IS NOT NULL),
  CONSTRAINT assignments_late_until CHECK (late_until IS NULL OR (late_policy <> 'none' AND late_until > due_at))
);

CREATE INDEX idx_assignments_course_due ON assignments (course_id, due_at);

CREATE TRIGGER trg_assignments_updated_at BEFORE UPDATE ON assignments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A file a teacher attached to an assignment, kept privately in object storage
-- under storage_key (as application_documents).
CREATE TABLE assignment_files (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id  UUID NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
  storage_key    TEXT NOT NULL CHECK (btrim(storage_key) <> ''),
  file_name      TEXT NOT NULL CHECK (char_length(btrim(file_name)) BETWEEN 1 AND 200),
  content_type   TEXT NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes     INT NOT NULL CHECK (size_bytes > 0),
  uploaded_by    UUID REFERENCES users (id) ON DELETE SET NULL,
  uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_assignment_files_storage_key ON assignment_files (storage_key);
CREATE INDEX idx_assignment_files_assignment ON assignment_files (assignment_id, uploaded_at);

-- One student's work on an assignment, and its grade. The row exists from the
-- student's first save; submitted_at is set when they hand it in and cleared
-- if they take it back (before the due time, and before it is graded).
--
-- A grade is graded_at with a score (for a scored assignment) and feedback.
-- Teachers grade privately; the student sees the grade once returned_at is
-- set. returned_score is the score they were last told, so a change after
-- returning can be told apart from an edit to the feedback alone.
CREATE TABLE assignment_submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id   UUID NOT NULL REFERENCES assignments (id) ON DELETE RESTRICT,
  student_id      UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  body            TEXT NOT NULL DEFAULT '' CHECK (char_length(body) <= 20000),
  submitted_at    TIMESTAMPTZ,
  score           NUMERIC(6, 2) CHECK (score >= 0),
  feedback        TEXT NOT NULL DEFAULT '' CHECK (char_length(feedback) <= 5000),
  graded_at       TIMESTAMPTZ,
  graded_by       UUID REFERENCES users (id) ON DELETE SET NULL,
  returned_at     TIMESTAMPTZ,
  returned_score  NUMERIC(6, 2),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT assignment_submissions_once UNIQUE (assignment_id, student_id),
  CONSTRAINT assignment_submissions_score_graded CHECK (score IS NULL OR graded_at IS NOT NULL),
  CONSTRAINT assignment_submissions_returned_graded CHECK (returned_at IS NULL OR graded_at IS NOT NULL)
);

CREATE INDEX idx_assignment_submissions_student ON assignment_submissions (student_id);

CREATE TRIGGER trg_assignment_submissions_updated_at BEFORE UPDATE ON assignment_submissions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A file a student added to their submission.
CREATE TABLE submission_files (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id  UUID NOT NULL REFERENCES assignment_submissions (id) ON DELETE CASCADE,
  storage_key    TEXT NOT NULL CHECK (btrim(storage_key) <> ''),
  file_name      TEXT NOT NULL CHECK (char_length(btrim(file_name)) BETWEEN 1 AND 200),
  content_type   TEXT NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes     INT NOT NULL CHECK (size_bytes > 0),
  uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_submission_files_storage_key ON submission_files (storage_key);
CREATE INDEX idx_submission_files_submission ON submission_files (submission_id, uploaded_at);

-- Every row that points to a stored file. The deletion job never deletes a key
-- listed here (see stored_file_deletions). A table that keeps stored files
-- adds itself here and to the triggers below.
CREATE VIEW stored_files_in_use AS
  SELECT storage_key FROM application_documents
  UNION ALL SELECT storage_key FROM assignment_files
  UNION ALL SELECT storage_key FROM submission_files;

-- Queues the file of a row that was deleted or whose file was replaced. A key
-- already queued (an upload's own entry) becomes due now. Replaces
-- queue_application_document_file, which only its table could use by name.
CREATE FUNCTION queue_stored_file() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO stored_file_deletions (storage_key) VALUES (OLD.storage_key)
  ON CONFLICT (storage_key) DO UPDATE SET delete_after = LEAST(stored_file_deletions.delete_after, NOW());
  RETURN NULL;
END $$;

DROP TRIGGER trg_application_documents_file_replaced ON application_documents;
DROP TRIGGER trg_application_documents_file_deleted ON application_documents;
DROP FUNCTION queue_application_document_file();

CREATE TRIGGER trg_application_documents_file_deleted AFTER DELETE ON application_documents
FOR EACH ROW EXECUTE FUNCTION queue_stored_file();

CREATE TRIGGER trg_application_documents_file_replaced AFTER UPDATE OF storage_key ON application_documents
FOR EACH ROW WHEN (OLD.storage_key IS DISTINCT FROM NEW.storage_key)
EXECUTE FUNCTION queue_stored_file();

CREATE TRIGGER trg_assignment_files_file_deleted AFTER DELETE ON assignment_files
FOR EACH ROW EXECUTE FUNCTION queue_stored_file();

CREATE TRIGGER trg_submission_files_file_deleted AFTER DELETE ON submission_files
FOR EACH ROW EXECUTE FUNCTION queue_stored_file();
