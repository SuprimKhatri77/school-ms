-- Academic years (2026/27) and their terms (Term 1..3, or Fall and Spring).
-- Terms belong to the year and are shared by every program: programs that
-- advance by term place their sections in one, yearly programs don't. Terms of
-- a year never overlap, so their dates give their order.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE academic_years (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL CHECK (btrim(name) <> ''),
  starts_on   DATE NOT NULL,
  ends_on     DATE NOT NULL,
  -- The year the app shows by default. At most one, by the index below.
  is_current  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT academic_years_dates CHECK (ends_on > starts_on),
  CONSTRAINT academic_years_no_overlap
    EXCLUDE USING gist (daterange(starts_on, ends_on, '[]') WITH &&)
);

CREATE UNIQUE INDEX idx_academic_years_name ON academic_years (lower(name));
CREATE UNIQUE INDEX idx_academic_years_one_current ON academic_years (is_current) WHERE is_current;

CREATE TRIGGER trg_academic_years_updated_at BEFORE UPDATE ON academic_years
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE academic_terms (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id  UUID NOT NULL REFERENCES academic_years (id) ON DELETE CASCADE,
  name              TEXT NOT NULL CHECK (btrim(name) <> ''),
  starts_on         DATE NOT NULL,
  ends_on           DATE NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT academic_terms_dates CHECK (ends_on > starts_on),
  CONSTRAINT academic_terms_no_overlap
    EXCLUDE USING gist (academic_year_id WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
);

CREATE UNIQUE INDEX idx_academic_terms_name ON academic_terms (academic_year_id, lower(name));
-- Lets sections reference a term together with its year, so a section can't
-- point at a term of another year.
CREATE UNIQUE INDEX idx_academic_terms_id_year ON academic_terms (id, academic_year_id);

CREATE TRIGGER trg_academic_terms_updated_at BEFORE UPDATE ON academic_terms
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A term lies within its year. Checked from both tables, since either side can
-- change. The API checks first; this catches what slips past.
CREATE FUNCTION check_term_within_year() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'academic_terms' THEN
    -- A concurrent change to the year's dates waits for this insert or update,
    -- and its own check (below) then sees this term.
    PERFORM 1 FROM academic_years WHERE id = NEW.academic_year_id FOR SHARE;
    IF EXISTS (
      SELECT 1 FROM academic_years y
      WHERE y.id = NEW.academic_year_id
        AND (NEW.starts_on < y.starts_on OR NEW.ends_on > y.ends_on)
    ) THEN
      RAISE EXCEPTION 'term must lie within its academic year'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'academic_terms_within_year';
    END IF;
  ELSE
    IF EXISTS (
      SELECT 1 FROM academic_terms t
      WHERE t.academic_year_id = NEW.id
        AND (t.starts_on < NEW.starts_on OR t.ends_on > NEW.ends_on)
    ) THEN
      RAISE EXCEPTION 'academic year must contain its terms'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'academic_terms_within_year';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_academic_terms_within_year
BEFORE INSERT OR UPDATE OF academic_year_id, starts_on, ends_on ON academic_terms
FOR EACH ROW EXECUTE FUNCTION check_term_within_year();

CREATE TRIGGER trg_academic_years_contain_terms
BEFORE UPDATE OF starts_on, ends_on ON academic_years
FOR EACH ROW EXECUTE FUNCTION check_term_within_year();
