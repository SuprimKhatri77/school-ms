-- name: CreateUser :one
INSERT INTO users (
  name,
  email,
  password_hash,
  roles,
  image_url
) VALUES (
  $1, $2, $3, $4, $5
)
RETURNING *;

-- name: GetUserByID :one
SELECT * FROM users
WHERE id = $1;

-- name: GetUserByEmail :one
SELECT * FROM users
WHERE email = $1;

-- name: ListUsers :many
SELECT
  id, name, email, roles, permissions, image_url, email_verified_at, created_at, updated_at
FROM users
WHERE
  (
    sqlc.narg('q')::TEXT IS NULL
    OR name  ILIKE '%' || sqlc.narg('q')::TEXT || '%'
    OR email ILIKE '%' || sqlc.narg('q')::TEXT || '%'
  )
  AND (
    sqlc.narg('role')::TEXT IS NULL
    OR roles @> ARRAY[sqlc.narg('role')::TEXT]
  )
ORDER BY created_at DESC, id
LIMIT  sqlc.narg('limit')::INT
OFFSET sqlc.narg('offset')::INT;

-- name: CountUsers :one
SELECT COUNT(*) FROM users
WHERE
  (
    sqlc.narg('q')::TEXT IS NULL
    OR name  ILIKE '%' || sqlc.narg('q')::TEXT || '%'
    OR email ILIKE '%' || sqlc.narg('q')::TEXT || '%'
  )
  AND (
    sqlc.narg('role')::TEXT IS NULL
    OR roles @> ARRAY[sqlc.narg('role')::TEXT]
  );

-- name: UpdateUser :one
UPDATE users SET
  name      = COALESCE(sqlc.narg('name')::TEXT,      name),
  email     = COALESCE(sqlc.narg('email')::TEXT,     email),
  image_url = COALESCE(sqlc.narg('image_url')::TEXT, image_url)
WHERE id = $1
RETURNING *;

-- name: UpdateUserPassword :one
UPDATE users SET
  password_hash = $2
WHERE id = $1
RETURNING id;

-- name: UpgradePasswordHash :exec
-- Only while the hash is still the one the password was checked against, so a
-- reset that lands meanwhile isn't undone.
UPDATE users SET
  password_hash = sqlc.arg(new_hash)
WHERE id = sqlc.arg(id) AND password_hash = sqlc.arg(old_hash);

-- name: DeleteUser :execresult
DELETE FROM users
WHERE id = $1;

-- name: GetUserByIDForUpdate :one
-- Locks the user for the rest of the transaction, so two role changes to the
-- same user apply one after the other. NO KEY UPDATE: roles and permissions
-- aren't keys, and this way the lock doesn't wait on (or deadlock with) a
-- transaction that has inserted a row referencing the user.
SELECT * FROM users
WHERE id = $1
FOR NO KEY UPDATE;

-- name: AcquireRoleChangeLock :exec
-- Role changes from the admin area run one at a time, so two superadmins
-- removing each other at once can't leave none. Released at commit or rollback.
SELECT pg_advisory_xact_lock(hashtext('user_roles'));

-- name: CountSuperadmins :one
SELECT COUNT(*) FROM users
WHERE roles @> ARRAY['superadmin']::TEXT[];

-- name: SetUserRoles :one
UPDATE users SET
  roles = @roles::TEXT[]
WHERE id = @id
RETURNING *;

-- name: InsertUserRoleEvents :exec
INSERT INTO user_role_events (user_id, role, action, actor_id)
SELECT @user_id, role, @action, sqlc.narg('actor_id')::UUID
FROM unnest(@roles::TEXT[]) AS role;

-- name: ListUserRoleEvents :many
SELECT
  e.id, e.role, e.action, e.created_at,
  e.actor_id, a.name AS actor_name
FROM user_role_events e
LEFT JOIN users a ON a.id = e.actor_id
WHERE e.user_id = $1
ORDER BY e.created_at DESC, e.id
LIMIT 50;

-- name: SetUserPermissions :one
UPDATE users SET
  permissions = @permissions::TEXT[]
WHERE id = @id
RETURNING *;

-- name: InsertUserPermissionEvents :exec
INSERT INTO user_permission_events (user_id, permission, action, actor_id)
SELECT @user_id, permission, @action, sqlc.narg('actor_id')::UUID
FROM unnest(@permissions::TEXT[]) AS permission;

-- name: ListUserPermissionEvents :many
SELECT
  e.id, e.permission, e.action, e.created_at,
  e.actor_id, a.name AS actor_name
FROM user_permission_events e
LEFT JOIN users a ON a.id = e.actor_id
WHERE e.user_id = $1
ORDER BY e.created_at DESC, e.id
LIMIT 50;
