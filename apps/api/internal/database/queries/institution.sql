-- name: GetInstitution :one
SELECT * FROM institution;

-- name: UpsertInstitution :one
INSERT INTO institution (
  id, name, short_name, kind, email, phone, address, website, logo_url, timezone, calendar, currency
) VALUES (
  TRUE, @name, @short_name, @kind, @email, @phone, @address, @website, @logo_url, @timezone, @calendar, @currency
)
ON CONFLICT (id) DO UPDATE SET
  name       = EXCLUDED.name,
  short_name = EXCLUDED.short_name,
  kind       = EXCLUDED.kind,
  email      = EXCLUDED.email,
  phone      = EXCLUDED.phone,
  address    = EXCLUDED.address,
  website    = EXCLUDED.website,
  logo_url   = EXCLUDED.logo_url,
  timezone   = EXCLUDED.timezone,
  calendar   = EXCLUDED.calendar,
  currency   = EXCLUDED.currency
RETURNING *;
