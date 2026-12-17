DROP TABLE user_role_events;

ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'member'
  CHECK (role IN ('superadmin', 'admin', 'member'));

-- Roles the old column can't hold (teacher, student, ...) are lost.
UPDATE users SET role = CASE
  WHEN 'superadmin' = ANY (roles) THEN 'superadmin'
  WHEN 'admin' = ANY (roles) THEN 'admin'
  ELSE 'member'
END;

CREATE INDEX idx_users_role ON users (role);

DROP INDEX idx_users_roles;
ALTER TABLE users DROP CONSTRAINT users_roles_normalized, DROP CONSTRAINT users_roles_known;
ALTER TABLE users DROP COLUMN roles;
DROP FUNCTION roles_are_normalized(TEXT[]);
