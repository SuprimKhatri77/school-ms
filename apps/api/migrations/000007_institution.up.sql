-- The one institution this deployment serves (one school, college or
-- university per installation). The CHECK on the key makes a second row
-- impossible. The row is missing until an admin fills in the settings.
CREATE TABLE institution (
  id          BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  name        TEXT NOT NULL CHECK (btrim(name) <> ''),
  short_name  TEXT,
  kind        TEXT NOT NULL CHECK (kind IN ('school', 'college', 'university')),
  email       TEXT CHECK (email = lower(email)),
  phone       TEXT,
  address     TEXT,
  website     TEXT,
  logo_url    TEXT,
  -- An IANA name such as Asia/Kathmandu, checked by the API. Dates such as
  -- "due today" are worked out in this zone.
  timezone    TEXT NOT NULL DEFAULT 'Asia/Kathmandu',
  -- ISO 4217, for invoices.
  currency    TEXT NOT NULL DEFAULT 'NPR' CHECK (currency ~ '^[A-Z]{3}$'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_institution_updated_at BEFORE UPDATE ON institution
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
