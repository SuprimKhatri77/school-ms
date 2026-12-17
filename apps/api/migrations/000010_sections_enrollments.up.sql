-- Who studies what, with whom, and who teaches it.
--
--   section     Grade 5 "A" in 2026/27, or Semester 3 "A" in Fall 2026
--   course      a subject taught to a section: Maths in 5-A
--   enrollment  a student in a section

-- One level, in one academic year (and one term, for programs that advance by
-- term). The level, year and term are fixed once created: enrollments copy them.
CREATE TABLE sections (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_level_id  UUID NOT NULL REFERENCES program_levels (id) ON DELETE RESTRICT,
  academic_year_id  UUID NOT NULL REFERENCES academic_years (id) ON DELETE RESTRICT,
  academic_term_id  UUID,
  name              TEXT NOT NULL CHECK (btrim(name) <> ''),
  -- The homeroom or batch coordinator. The API checks they hold the teacher role.
  class_teacher_id  UUID REFERENCES users (id) ON DELETE SET NULL,
  capacity          INT CHECK (capacity > 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sections_term_in_year FOREIGN KEY (academic_term_id, academic_year_id)
    REFERENCES academic_terms (id, academic_year_id) ON DELETE RESTRICT
);

-- NULLS NOT DISTINCT: two yearly sections named "A" for the same level and year
-- clash even though both have no term.
CREATE UNIQUE INDEX idx_sections_name
  ON sections (program_level_id, academic_year_id, academic_term_id, lower(name)) NULLS NOT DISTINCT;
CREATE INDEX idx_sections_year ON sections (academic_year_id);
CREATE INDEX idx_sections_term ON sections (academic_term_id) WHERE academic_term_id IS NOT NULL;
CREATE INDEX idx_sections_class_teacher ON sections (class_teacher_id) WHERE class_teacher_id IS NOT NULL;

CREATE TRIGGER trg_sections_updated_at BEFORE UPDATE ON sections
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A term-based program's sections need a term; a yearly program's have none.
-- FOR SHARE on the program makes a concurrent change of advances_by wait for
-- this insert, so trg_programs_advances_by_fixed then sees the section.
CREATE FUNCTION check_section_term() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  advances TEXT;
BEGIN
  SELECT p.advances_by INTO advances
  FROM program_levels l JOIN programs p ON p.id = l.program_id
  WHERE l.id = NEW.program_level_id
  FOR SHARE OF p;

  IF advances = 'term' AND NEW.academic_term_id IS NULL THEN
    RAISE EXCEPTION 'sections of a term-based program need a term'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'sections_term_matches_program';
  END IF;
  IF advances = 'year' AND NEW.academic_term_id IS NOT NULL THEN
    RAISE EXCEPTION 'sections of a yearly program have no term'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'sections_term_matches_program';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_sections_term BEFORE INSERT ON sections
FOR EACH ROW EXECUTE FUNCTION check_section_term();

CREATE FUNCTION check_section_period_fixed() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.program_level_id IS DISTINCT FROM OLD.program_level_id
     OR NEW.academic_year_id IS DISTINCT FROM OLD.academic_year_id
     OR NEW.academic_term_id IS DISTINCT FROM OLD.academic_term_id THEN
    RAISE EXCEPTION 'a section''s level, year and term cannot change'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'sections_period_fixed';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_sections_period_fixed
BEFORE UPDATE OF program_level_id, academic_year_id, academic_term_id ON sections
FOR EACH ROW EXECUTE FUNCTION check_section_period_fixed();

-- Switching a program between yearly and term-based would strand its sections.
CREATE FUNCTION check_program_advances_by_fixed() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.advances_by IS DISTINCT FROM OLD.advances_by AND EXISTS (
    SELECT 1 FROM sections s JOIN program_levels l ON l.id = s.program_level_id
    WHERE l.program_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'a program with sections cannot change how it advances'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'programs_advances_by_fixed';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_programs_advances_by_fixed BEFORE UPDATE OF advances_by ON programs
FOR EACH ROW EXECUTE FUNCTION check_program_advances_by_fixed();

-- A subject taught to a section.
CREATE TABLE courses (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id  UUID NOT NULL REFERENCES sections (id) ON DELETE CASCADE,
  subject_id  UUID NOT NULL REFERENCES subjects (id) ON DELETE RESTRICT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT courses_subject_once UNIQUE (section_id, subject_id)
);

CREATE INDEX idx_courses_subject ON courses (subject_id);

CREATE TRIGGER trg_courses_updated_at BEFORE UPDATE ON courses
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A course can have several teachers, and a teacher teaches many courses. The
-- API checks they hold the teacher role.
CREATE TABLE course_teachers (
  course_id   UUID NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  teacher_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- The teacher in charge, shown on timetables and report cards.
  is_lead     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (course_id, teacher_id)
);

CREATE INDEX idx_course_teachers_teacher ON course_teachers (teacher_id);

-- A student in a section. The program, year and term are copied from the
-- section, so the database can allow one active enrollment per student per
-- program and year (or term): a student isn't in 5-A and 5-B at once, but can
-- take two programs.
CREATE TABLE enrollments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  section_id        UUID NOT NULL REFERENCES sections (id) ON DELETE RESTRICT,
  -- Copied from the section by trg_enrollments_period; never written directly.
  program_id        UUID NOT NULL,
  academic_year_id  UUID NOT NULL,
  academic_term_id  UUID,
  status            TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'completed', 'withdrawn', 'transferred')),
  roll_number       TEXT CHECK (btrim(roll_number) <> ''),
  enrolled_on       DATE NOT NULL DEFAULT CURRENT_DATE,
  ended_on          DATE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT enrollments_student_section UNIQUE (student_id, section_id),
  CONSTRAINT enrollments_dates CHECK (ended_on IS NULL OR ended_on >= enrolled_on),
  -- An enrollment ends exactly when it stops being active.
  CONSTRAINT enrollments_ended_when_inactive CHECK ((status = 'active') = (ended_on IS NULL))
);

CREATE UNIQUE INDEX idx_enrollments_one_active
  ON enrollments (student_id, program_id, academic_year_id, academic_term_id) NULLS NOT DISTINCT
  WHERE status = 'active';
CREATE UNIQUE INDEX idx_enrollments_roll_number
  ON enrollments (section_id, roll_number) WHERE roll_number IS NOT NULL AND status = 'active';
CREATE INDEX idx_enrollments_section ON enrollments (section_id) WHERE status = 'active';

CREATE TRIGGER trg_enrollments_updated_at BEFORE UPDATE ON enrollments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Runs on every insert and update, so the copied columns always match the
-- section whatever a statement tries to write.
CREATE FUNCTION copy_enrollment_period() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  SELECT l.program_id, s.academic_year_id, s.academic_term_id
  INTO NEW.program_id, NEW.academic_year_id, NEW.academic_term_id
  FROM sections s JOIN program_levels l ON l.id = s.program_level_id
  WHERE s.id = NEW.section_id;
  -- An unknown section leaves program_id NULL; the NOT NULL check then fails
  -- before the foreign key would, so report it as the foreign key would.
  IF NOT FOUND THEN
    RAISE EXCEPTION 'section % does not exist', NEW.section_id
      USING ERRCODE = 'foreign_key_violation', CONSTRAINT = 'enrollments_section_id_fkey';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_enrollments_period BEFORE INSERT OR UPDATE ON enrollments
FOR EACH ROW EXECUTE FUNCTION copy_enrollment_period();
