package impersonation

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// Two starts by the same person at the same moment must not leave two running
// impersonations. The first stays uncommitted while the second runs, which is
// the window a missing lock would let through. It needs real transactions, so
// it commits and cleans up after itself.
func TestStartConcurrentBySameActor(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	require.NoError(t, err)
	t.Cleanup(pool.Close)
	q := db.New(pool)

	newUser := func(roles ...string) db.User {
		u, err := q.CreateUser(ctx, db.CreateUserParams{
			Name: "Race " + uuid.NewString()[:8], Email: uuid.NewString() + "@impersonation.test",
			PasswordHash: "not-a-real-hash", Roles: constants.NormalizeRoles(roles),
		})
		require.NoError(t, err)
		return u
	}
	// An admin allowed to impersonate, not a superadmin: this test commits its
	// users, and a committed superadmin would throw off the users package's
	// last-superadmin test when the packages run at the same time.
	actor := newUser(constants.RoleAdmin)
	actor, err = q.SetUserPermissions(ctx, db.SetUserPermissionsParams{ID: actor.ID, Permissions: []string{constants.PermissionImpersonate}})
	require.NoError(t, err)
	first, second := newUser(constants.RoleStudent), newUser(constants.RoleTeacher)
	ids := []pgtype.UUID{actor.ID, first.ID, second.ID}
	t.Cleanup(func() {
		ctx := context.Background()
		_, _ = pool.Exec(ctx, `DELETE FROM impersonation_sessions WHERE actor_id = ANY($1)`, ids)
		_, _ = pool.Exec(ctx, `DELETE FROM users WHERE id = ANY($1)`, ids)
	})

	params := func(target db.User) StartParams {
		return StartParams{ActorID: actor.ID, TargetID: target.ID, Reason: "race"}
	}

	// The first start, not yet committed.
	tx, err := pool.Begin(ctx)
	require.NoError(t, err)
	defer func() { _ = tx.Rollback(ctx) }()
	started, err := NewStore(tx).start(ctx, params(first))
	require.NoError(t, err)

	// Meanwhile the same actor starts another.
	type outcome struct {
		started Started
		err     error
	}
	done := make(chan outcome, 1)
	go func() {
		s, err := NewStore(pool).start(ctx, params(second))
		done <- outcome{s, err}
	}()

	select {
	case o := <-done:
		t.Fatalf("the second start finished while the first was open (err: %v); starts aren't serialized", o.err)
	case <-time.After(300 * time.Millisecond):
	}
	require.NoError(t, tx.Commit(ctx))

	o := <-done
	require.NoError(t, o.err)
	assert.Equal(t, []pgtype.UUID{started.Session.ID}, o.started.Replaced, "the second replaces the first")

	var active int
	require.NoError(t, pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM impersonation_sessions WHERE actor_id = $1 AND ended_at IS NULL`, actor.ID).Scan(&active))
	assert.Equal(t, 1, active)
}
