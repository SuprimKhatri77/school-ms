-- Admissions: the school opens a round for one level of a program, people
-- apply through it, and staff decide.
--
--   admission round   Grade 1 for 2026/27, open 1 to 30 Chaitra, 40 seats
--   round field       an extra question on its form ("Previous school")
--   round document    a file it asks for ("Birth certificate")
--   application       one person's answers to one round, and where it stands
--   event             each step of an application, with staff notes

-- A round admits to one level, in one academic year (and one term, for
-- programs that advance by term), like a section. Draft until published; open
-- from opens_on to closes_on, inclusive, in the institution's time zone.
CREATE TABLE admission_rounds (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_level_id  UUID NOT NULL REFERENCES program_levels (id) ON DELETE RESTRICT,
  academic_year_id  UUID NOT NULL REFERENCES academic_years (id) ON DELETE RESTRICT,
  academic_term_id  UUID,
  title             TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  description       TEXT CHECK (char_length(description) <= 4000),
  opens_on          DATE NOT NULL,
  closes_on         DATE NOT NULL,
  -- How many applicants can be accepted; no limit when null.
  seats             INT CHECK (seats > 0),
  published_at      TIMESTAMPTZ,
  created_by        UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admission_rounds_dates CHECK (closes_on >= opens_on),
  CONSTRAINT admission_rounds_term_in_year FOREIGN KEY (academic_term_id, academic_year_id)
    REFERENCES academic_terms (id, academic_year_id) ON DELETE RESTRICT
);

CREATE INDEX idx_admission_rounds_level ON admission_rounds (program_level_id);
CREATE INDEX idx_admission_rounds_year ON admission_rounds (academic_year_id);
CREATE INDEX idx_admission_rounds_term ON admission_rounds (academic_term_id) WHERE academic_term_id IS NOT NULL;
-- The public list: published rounds that haven't closed.
CREATE INDEX idx_admission_rounds_published ON admission_rounds (closes_on) WHERE published_at IS NOT NULL;

CREATE TRIGGER trg_admission_rounds_updated_at BEFORE UPDATE ON admission_rounds
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A term-based program's rounds need a term; a yearly program's have none. The
-- same rule as sections, and the same lock on the program (see
-- check_section_term).
CREATE FUNCTION check_admission_round_term() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  advances TEXT;
BEGIN
  SELECT p.advances_by INTO advances
  FROM program_levels l JOIN programs p ON p.id = l.program_id
  WHERE l.id = NEW.program_level_id
  FOR SHARE OF p;

  IF advances = 'term' AND NEW.academic_term_id IS NULL THEN
    RAISE EXCEPTION 'rounds of a term-based program need a term'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'admission_rounds_term_matches_program';
  END IF;
  IF advances = 'year' AND NEW.academic_term_id IS NOT NULL THEN
    RAISE EXCEPTION 'rounds of a yearly program have no term'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'admission_rounds_term_matches_program';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_admission_rounds_term
BEFORE INSERT OR UPDATE OF program_level_id, academic_term_id ON admission_rounds
FOR EACH ROW EXECUTE FUNCTION check_admission_round_term();

-- Switching a program between yearly and term-based would strand its rounds as
-- well as its sections.
CREATE OR REPLACE FUNCTION check_program_advances_by_fixed() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.advances_by IS DISTINCT FROM OLD.advances_by AND (
    EXISTS (
      SELECT 1 FROM sections s JOIN program_levels l ON l.id = s.program_level_id
      WHERE l.program_id = NEW.id
    ) OR EXISTS (
      SELECT 1 FROM admission_rounds r JOIN program_levels l ON l.id = r.program_level_id
      WHERE l.program_id = NEW.id
    )
  ) THEN
    RAISE EXCEPTION 'a program with sections or admission rounds cannot change how it advances'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'programs_advances_by_fixed';
  END IF;
  RETURN NEW;
END $$;

-- The extra questions on a round's form, in order. Answers are kept by field
-- id, so the API edits fields in place and won't change them once the round has
-- a submitted application.
CREATE TABLE admission_round_fields (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id    UUID NOT NULL REFERENCES admission_rounds (id) ON DELETE CASCADE,
  position    SMALLINT NOT NULL CHECK (position > 0),
  label       TEXT NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 120),
  help        TEXT CHECK (char_length(help) <= 300),
  kind        TEXT NOT NULL CHECK (kind IN ('text', 'long_text', 'number', 'date', 'choice', 'yes_no')),
  -- The choices of a choice field; empty for every other kind.
  options     TEXT[] NOT NULL DEFAULT '{}',
  required    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admission_round_fields_options CHECK ((kind = 'choice') = (cardinality(options) > 0)),
  CONSTRAINT admission_round_fields_options_count CHECK (cardinality(options) <= 30),
  -- Deferred, so a reorder can swap two positions within one transaction.
  CONSTRAINT admission_round_fields_position UNIQUE (round_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TRIGGER trg_admission_round_fields_updated_at BEFORE UPDATE ON admission_round_fields
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- The files a round asks for, in order.
CREATE TABLE admission_round_documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id    UUID NOT NULL REFERENCES admission_rounds (id) ON DELETE CASCADE,
  position    SMALLINT NOT NULL CHECK (position > 0),
  name        TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  help        TEXT CHECK (char_length(help) <= 300),
  required    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admission_round_documents_position UNIQUE (round_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TRIGGER trg_admission_round_documents_updated_at BEFORE UPDATE ON admission_round_documents
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- One person's application to one round. The account is the future student's
-- (a parent may sign up for their child); accepting it makes that account a
-- student and enrolls it. The basic details are columns, nullable while a
-- draft; the API requires them on submit. Answers to the round's own fields
-- are a JSON object keyed by field id.
--
-- draft -> submitted -> shortlisted / waitlisted -> accepted / rejected;
-- withdrawn by the applicant before a decision.
CREATE TABLE applications (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id         UUID NOT NULL REFERENCES admission_rounds (id) ON DELETE RESTRICT,
  applicant_id     UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  status           TEXT NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft', 'submitted', 'shortlisted', 'waitlisted', 'accepted', 'rejected', 'withdrawn')),
  student_name     TEXT CHECK (char_length(btrim(student_name)) BETWEEN 1 AND 120),
  date_of_birth    DATE,
  guardian_name    TEXT CHECK (char_length(btrim(guardian_name)) BETWEEN 1 AND 120),
  guardian_phone   TEXT CHECK (char_length(btrim(guardian_phone)) BETWEEN 1 AND 30),
  address          TEXT CHECK (char_length(btrim(address)) BETWEEN 1 AND 300),
  answers          JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(answers) = 'object'),
  submitted_at     TIMESTAMPTZ,
  decided_at       TIMESTAMPTZ,
  -- The enrollment accepting created.
  enrollment_id    UUID REFERENCES enrollments (id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT applications_once_per_round UNIQUE (round_id, applicant_id),
  CONSTRAINT applications_submitted CHECK ((status = 'draft') = (submitted_at IS NULL)),
  CONSTRAINT applications_decided CHECK ((status IN ('accepted', 'rejected')) = (decided_at IS NOT NULL)),
  CONSTRAINT applications_enrolled CHECK (enrollment_id IS NULL OR status = 'accepted')
);

CREATE INDEX idx_applications_round_status ON applications (round_id, status, submitted_at);
CREATE INDEX idx_applications_applicant ON applications (applicant_id);

CREATE TRIGGER trg_applications_updated_at BEFORE UPDATE ON applications
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A file uploaded for one of the round's documents, kept privately in object
-- storage under storage_key. One file per document; uploading again replaces it.
CREATE TABLE application_documents (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id     UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  round_document_id  UUID NOT NULL REFERENCES admission_round_documents (id) ON DELETE CASCADE,
  storage_key        TEXT NOT NULL CHECK (btrim(storage_key) <> ''),
  file_name          TEXT NOT NULL CHECK (char_length(btrim(file_name)) BETWEEN 1 AND 200),
  content_type       TEXT NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes         INT NOT NULL CHECK (size_bytes > 0),
  uploaded_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT application_documents_once UNIQUE (application_id, round_document_id)
);

CREATE INDEX idx_application_documents_round_document ON application_documents (round_document_id);

-- Each step of an application and every staff note, oldest first. Rows are
-- only inserted. Notes are for staff; the applicant sees the steps.
CREATE TABLE application_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id  UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  actor_id        UUID REFERENCES users (id) ON DELETE SET NULL,
  action          TEXT NOT NULL
                  CHECK (action IN ('submitted', 'shortlisted', 'waitlisted', 'accepted', 'rejected', 'withdrawn', 'note')),
  note            TEXT CHECK (char_length(btrim(note)) BETWEEN 1 AND 2000),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT application_events_note CHECK (action <> 'note' OR note IS NOT NULL)
);

CREATE INDEX idx_application_events_application ON application_events (application_id, created_at);
