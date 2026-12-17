-- What the institution teaches. One shape covers schools and universities:
--
--   program       "School" (Nursery–12)        "BSc CSIT"           "MBA"
--   advances by   year                          term (semester)      year
--   levels        Nursery, LKG, ..., Grade 12   Semester 1..8        Year 1..2

CREATE TABLE programs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code         TEXT NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{0,19}$'),
  name         TEXT NOT NULL CHECK (btrim(name) <> ''),
  description  TEXT,
  -- How students move up a level: once a year (schools, yearly university
  -- programs) or every term (semester programs). Sections of a term-based
  -- program belong to a term. Fixed once the program has sections.
  advances_by  TEXT NOT NULL CHECK (advances_by IN ('year', 'term')),
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_programs_code ON programs (code);

CREATE TRIGGER trg_programs_updated_at BEFORE UPDATE ON programs
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- The ordered stages of a program: Nursery..Grade 12, Year 1..4, Semester 1..8.
CREATE TABLE program_levels (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id  UUID NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  -- Order within the program, from 1.
  position    SMALLINT NOT NULL CHECK (position > 0),
  name        TEXT NOT NULL CHECK (btrim(name) <> ''),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT program_levels_position UNIQUE (program_id, position)
);

CREATE UNIQUE INDEX idx_program_levels_name ON program_levels (program_id, lower(name));

CREATE TRIGGER trg_program_levels_updated_at BEFORE UPDATE ON program_levels
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE subjects (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          TEXT NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{0,19}$'),
  name          TEXT NOT NULL CHECK (btrim(name) <> ''),
  description   TEXT,
  -- Universities count credits; schools usually leave it empty.
  credit_hours  NUMERIC(4, 1) CHECK (credit_hours > 0),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_subjects_code ON subjects (code);

CREATE TRIGGER trg_subjects_updated_at BEFORE UPDATE ON subjects
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- What a level studies. A new section of the level starts with these as its
-- courses; changing the curriculum later doesn't touch existing sections.
CREATE TABLE curriculum_subjects (
  program_level_id  UUID NOT NULL REFERENCES program_levels (id) ON DELETE CASCADE,
  subject_id        UUID NOT NULL REFERENCES subjects (id) ON DELETE RESTRICT,
  is_elective       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (program_level_id, subject_id)
);

CREATE INDEX idx_curriculum_subjects_subject ON curriculum_subjects (subject_id);
