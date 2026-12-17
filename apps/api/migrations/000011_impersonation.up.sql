-- Permissions are extra abilities granted to individual users on top of their
-- roles. The first is impersonate: viewing the app as another user, read-only,
-- to reproduce a problem they report. Superadmins can always impersonate; a
-- superadmin can grant it to chosen admins.
ALTER TABLE users
  ADD COLUMN permissions TEXT[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT users_permissions_known CHECK (permissions <@ ARRAY['impersonate']::TEXT[]),
  -- Sorted and without duplicates, like roles (the function works on any set).
  ADD CONSTRAINT users_permissions_normalized CHECK (roles_are_normalized(permissions));

-- Who granted or removed which permission, and when. Rows are only inserted.
CREATE TABLE user_permission_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  permission TEXT NOT NULL,
  action     TEXT NOT NULL CHECK (action IN ('granted', 'revoked')),
  actor_id   UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_permission_events_user ON user_permission_events (user_id, created_at DESC);

-- One row per impersonation, kept as the audit trail. A session ends when it
-- is stopped (including by logging out or going back to one's own account),
-- replaced by the same person starting another, cut short because the
-- impersonator lost the permission, because either user's roles changed, or
-- because either user's sessions were revoked (log out everywhere, password
-- reset); otherwise it simply expires.
-- The users are referenced without ON DELETE, so the trail can't vanish with
-- an account.
CREATE TABLE impersonation_sessions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id   UUID NOT NULL REFERENCES users (id),
  target_id  UUID NOT NULL REFERENCES users (id),
  reason     TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  ended_at   TIMESTAMPTZ,
  end_reason TEXT CHECK (end_reason IN ('stopped', 'replaced', 'permission_revoked', 'roles_changed', 'sessions_revoked')),
  ip         TEXT,
  user_agent TEXT,
  CONSTRAINT impersonation_sessions_not_self CHECK (actor_id <> target_id),
  CONSTRAINT impersonation_sessions_expiry CHECK (expires_at > started_at),
  CONSTRAINT impersonation_sessions_ended CHECK (
    (ended_at IS NULL AND end_reason IS NULL)
    OR (ended_at IS NOT NULL AND end_reason IS NOT NULL AND ended_at >= started_at)
  )
);

CREATE INDEX idx_impersonation_sessions_started ON impersonation_sessions (started_at DESC, id);
CREATE INDEX idx_impersonation_sessions_actor ON impersonation_sessions (actor_id, started_at DESC);
CREATE INDEX idx_impersonation_sessions_target ON impersonation_sessions (target_id, started_at DESC);
CREATE INDEX idx_impersonation_sessions_active ON impersonation_sessions (actor_id) WHERE ended_at IS NULL;
