DROP TABLE IF EXISTS impersonation_sessions;
DROP TABLE IF EXISTS user_permission_events;
ALTER TABLE users
  DROP CONSTRAINT IF EXISTS users_permissions_normalized,
  DROP CONSTRAINT IF EXISTS users_permissions_known,
  DROP COLUMN IF EXISTS permissions;
