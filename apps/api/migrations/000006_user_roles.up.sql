-- A user can hold several roles at once (an admin who also teaches, a teacher
-- who is also a guardian), so the single role column becomes a set. A user with
-- no roles is a signed-up account that hasn't applied or been given access yet.

-- Roles are stored sorted and without duplicates, which the API also does before
-- writing. The CHECK keeps a bad write from producing a set the API would refuse.
CREATE FUNCTION roles_are_normalized(roles TEXT[]) RETURNS BOOLEAN
LANGUAGE SQL IMMUTABLE STRICT AS $$
  -- Byte order, matching how the API sorts (Go's sort.Strings), whatever the
  -- database's default collation.
  SELECT roles = ARRAY(SELECT DISTINCT r COLLATE "C" FROM unnest(roles) AS r ORDER BY 1)
$$;

ALTER TABLE users ADD COLUMN roles TEXT[] NOT NULL DEFAULT '{}';

UPDATE users SET roles = CASE role WHEN 'member' THEN '{}' ELSE ARRAY[role] END;

-- Only a superadmin can make admins, so an installation needs one. Before this
-- migration the seed created plain admins, so promote the earliest admin if no
-- superadmin exists. A fresh database has no users and gets one from the seed.
UPDATE users SET roles = ARRAY['admin', 'superadmin']
WHERE id = (
  SELECT id FROM users
  WHERE roles = ARRAY['admin']
    AND NOT EXISTS (SELECT 1 FROM users WHERE roles @> ARRAY['superadmin'])
  ORDER BY created_at, id
  LIMIT 1
);

ALTER TABLE users
  ADD CONSTRAINT users_roles_known CHECK (
    roles <@ ARRAY['admin', 'applicant', 'guardian', 'student', 'superadmin', 'teacher']::TEXT[]
  ),
  ADD CONSTRAINT users_roles_normalized CHECK (roles_are_normalized(roles));

DROP INDEX idx_users_role;
ALTER TABLE users DROP COLUMN role;

-- Supports "every teacher" style lookups: WHERE roles @> ARRAY['teacher'].
CREATE INDEX idx_users_roles ON users USING GIN (roles);

-- Who gave or took away which role, and when. Rows are only ever inserted.
CREATE TABLE user_role_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role       TEXT NOT NULL,
  action     TEXT NOT NULL CHECK (action IN ('granted', 'revoked')),
  -- NULL when the system made the change, such as the seed or an accepted admission.
  actor_id   UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_role_events_user ON user_role_events (user_id, created_at DESC);
