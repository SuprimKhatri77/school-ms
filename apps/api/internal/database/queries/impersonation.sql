-- name: GetUserForImpersonating :one
-- Locks the impersonator until the transaction ends: role and permission
-- changes wait for it, and so does their next start, which then sees and
-- replaces this one. Foreign keys to the user aren't blocked.
SELECT * FROM users
WHERE id = $1
FOR NO KEY UPDATE;

-- name: GetUserForShare :one
-- Locks the user against changes (roles, permissions) until the transaction
-- ends, while letting other readers through.
SELECT * FROM users
WHERE id = $1
FOR SHARE;

-- name: CreateImpersonationSession :one
-- Times come from the database clock, like ended_at below, so they can't
-- disagree with it.
INSERT INTO impersonation_sessions (actor_id, target_id, reason, expires_at, ip, user_agent)
VALUES (@actor_id, @target_id, @reason, NOW() + make_interval(secs => @ttl_seconds::FLOAT8), sqlc.narg('ip'), sqlc.narg('user_agent'))
RETURNING *;

-- name: EndActiveImpersonations :many
-- Ends the actor's sessions that haven't ended or expired, returning their IDs
-- so their tokens can be revoked.
-- NOW() is when this transaction began, which can be before a session that
-- committed while it waited for a lock started; GREATEST keeps the order.
UPDATE impersonation_sessions SET
  ended_at = GREATEST(NOW(), started_at),
  end_reason = @end_reason
WHERE actor_id = @actor_id
  AND ended_at IS NULL
  AND expires_at > NOW()
RETURNING id;

-- name: EndImpersonationsOfUser :many
-- Ends the running sessions the user is in, as impersonator or as target,
-- returning their IDs. Used when the user's tokens are revoked, which already
-- makes those sessions' tokens useless; this keeps the audit in step.
UPDATE impersonation_sessions SET
  ended_at = GREATEST(NOW(), started_at),
  end_reason = @end_reason
WHERE (actor_id = @user_id OR target_id = @user_id)
  AND ended_at IS NULL
  AND expires_at > NOW()
RETURNING id;

-- name: EndImpersonation :execrows
-- An expired session keeps its natural end rather than being marked stopped.
UPDATE impersonation_sessions SET
  ended_at = GREATEST(NOW(), started_at),
  end_reason = 'stopped'
WHERE id = $1
  AND ended_at IS NULL
  AND expires_at > NOW();

-- name: ListImpersonationSessions :many
SELECT
  s.id, s.reason, s.started_at, s.expires_at, s.ended_at, s.end_reason, s.ip, s.user_agent,
  s.actor_id, a.name AS actor_name, a.email AS actor_email,
  s.target_id, t.name AS target_name, t.email AS target_email
FROM impersonation_sessions s
JOIN users a ON a.id = s.actor_id
JOIN users t ON t.id = s.target_id
WHERE (sqlc.narg('actor_id')::UUID IS NULL OR s.actor_id = sqlc.narg('actor_id')::UUID)
  AND (sqlc.narg('target_id')::UUID IS NULL OR s.target_id = sqlc.narg('target_id')::UUID)
ORDER BY s.started_at DESC, s.id
LIMIT @lim OFFSET @off;

-- name: CountImpersonationSessions :one
SELECT COUNT(*) FROM impersonation_sessions
WHERE (sqlc.narg('actor_id')::UUID IS NULL OR actor_id = sqlc.narg('actor_id')::UUID)
  AND (sqlc.narg('target_id')::UUID IS NULL OR target_id = sqlc.narg('target_id')::UUID);
