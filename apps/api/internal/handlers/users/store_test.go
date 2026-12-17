package users

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// testPool connects to TEST_DATABASE_URL, or skips the test without it. CI sets
// it in the migrations job.
func testPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	pool, err := pgxpool.New(context.Background(), url)
	require.NoError(t, err)
	t.Cleanup(pool.Close)
	return pool
}

// testTx is a transaction rolled back when the test ends, so it leaves no rows.
func testTx(t *testing.T) pgx.Tx {
	t.Helper()
	ctx := context.Background()
	tx, err := testPool(t).Begin(ctx)
	require.NoError(t, err)
	t.Cleanup(func() { _ = tx.Rollback(ctx) })
	return tx
}

func createUser(t *testing.T, q *db.Queries, roles ...string) db.User {
	t.Helper()
	user, err := q.CreateUser(context.Background(), db.CreateUserParams{
		Name:         "Test User",
		Email:        uuid.NewString() + "@roles.test",
		PasswordHash: "not-a-real-hash",
		Roles:        constants.NormalizeRoles(roles),
	})
	require.NoError(t, err)
	return user
}

func TestPgStoreSetRoles(t *testing.T) {
	ctx := context.Background()
	tx := testTx(t)
	q := db.New(tx)
	store := NewStore(tx)

	// Other rows may exist in a dev database, so each case makes its own users.
	t.Run("admin grants and revokes ordinary roles, with history", func(t *testing.T) {
		admin := createUser(t, q, constants.RoleAdmin)
		target := createUser(t, q, constants.RoleStudent)

		user, changed, err := store.SetRoles(ctx, admin.ID, target.ID, []string{constants.RoleTeacher, constants.RoleGuardian, constants.RoleTeacher})
		require.NoError(t, err)
		assert.True(t, changed)
		assert.Equal(t, []string{constants.RoleGuardian, constants.RoleTeacher}, user.Roles)

		events, err := q.ListUserRoleEvents(ctx, target.ID)
		require.NoError(t, err)
		actions := map[string]string{}
		for _, e := range events {
			actions[e.Role] = e.Action
			assert.Equal(t, admin.ID, e.ActorID)
		}
		assert.Equal(t, map[string]string{
			constants.RoleGuardian: "granted",
			constants.RoleTeacher:  "granted",
			constants.RoleStudent:  "revoked",
		}, actions)
	})

	t.Run("setting the same roles changes nothing", func(t *testing.T) {
		admin := createUser(t, q, constants.RoleAdmin)
		target := createUser(t, q, constants.RoleTeacher)

		_, changed, err := store.SetRoles(ctx, admin.ID, target.ID, []string{constants.RoleTeacher})
		require.NoError(t, err)
		assert.False(t, changed)
		events, err := q.ListUserRoleEvents(ctx, target.ID)
		require.NoError(t, err)
		assert.Empty(t, events)
	})

	t.Run("admin cannot make or unmake admins", func(t *testing.T) {
		admin := createUser(t, q, constants.RoleAdmin)
		plain := createUser(t, q)
		other := createUser(t, q, constants.RoleAdmin)

		_, _, err := store.SetRoles(ctx, admin.ID, plain.ID, []string{constants.RoleAdmin})
		assert.ErrorIs(t, err, ErrPrivilegedRole)
		_, _, err = store.SetRoles(ctx, admin.ID, other.ID, []string{})
		assert.ErrorIs(t, err, ErrPrivilegedRole)
		_, _, err = store.SetRoles(ctx, admin.ID, admin.ID, []string{constants.RoleAdmin, constants.RoleSuperAdmin})
		assert.ErrorIs(t, err, ErrPrivilegedRole, "nor promote themselves")
	})

	t.Run("the actor's roles come from the database, not the token", func(t *testing.T) {
		formerAdmin := createUser(t, q, constants.RoleTeacher)
		target := createUser(t, q)

		_, _, err := store.SetRoles(ctx, formerAdmin.ID, target.ID, []string{constants.RoleStudent})
		assert.ErrorIs(t, err, ErrNotAdmin)
	})

	t.Run("superadmin makes admins", func(t *testing.T) {
		super := createUser(t, q, constants.RoleSuperAdmin)
		target := createUser(t, q, constants.RoleTeacher)

		user, _, err := store.SetRoles(ctx, super.ID, target.ID, []string{constants.RoleAdmin, constants.RoleTeacher})
		require.NoError(t, err)
		assert.Equal(t, []string{constants.RoleAdmin, constants.RoleTeacher}, user.Roles)
	})

	t.Run("unknown target is not found", func(t *testing.T) {
		admin := createUser(t, q, constants.RoleAdmin)
		missing := pgtype.UUID{Bytes: uuid.New(), Valid: true}

		_, _, err := store.SetRoles(ctx, admin.ID, missing, []string{})
		assert.ErrorIs(t, err, pgx.ErrNoRows)
	})
}

func TestPgStoreKeepsOneSuperadmin(t *testing.T) {
	ctx := context.Background()
	tx := testTx(t)
	q := db.New(tx)
	store := NewStore(tx)

	// Start from a known state inside the rolled-back transaction.
	_, err := tx.Exec(ctx, `UPDATE users SET roles = array_remove(roles, 'superadmin')`)
	require.NoError(t, err)

	only := createUser(t, q, constants.RoleSuperAdmin)
	_, _, err = store.SetRoles(ctx, only.ID, only.ID, []string{constants.RoleAdmin})
	assert.ErrorIs(t, err, ErrLastSuperadmin)

	second := createUser(t, q, constants.RoleSuperAdmin)
	user, _, err := store.SetRoles(ctx, second.ID, only.ID, []string{constants.RoleAdmin})
	require.NoError(t, err, "with two, one can be removed")
	assert.Equal(t, []string{constants.RoleAdmin}, user.Roles)
}

// Two superadmins removing each other at the same moment must not leave none.
// The first change stays uncommitted while the second runs, which is exactly the
// window a missing lock would let through. It needs real transactions, so it
// commits and cleans up after itself.
func TestPgStoreConcurrentSuperadminRemoval(t *testing.T) {
	ctx := context.Background()
	pool := testPool(t)
	q := db.New(pool)

	var existing int64
	require.NoError(t, pool.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE roles @> '{superadmin}'`).Scan(&existing))
	if existing > 0 {
		t.Skip("the database already has superadmins; this test needs to be the only one")
	}

	a := createUser(t, q, constants.RoleSuperAdmin)
	b := createUser(t, q, constants.RoleSuperAdmin)
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = ANY($1)`, []pgtype.UUID{a.ID, b.ID})
	})

	// a removes b, but doesn't commit yet.
	first, err := pool.Begin(ctx)
	require.NoError(t, err)
	defer func() { _ = first.Rollback(ctx) }()
	_, _, err = NewStore(first).SetRoles(ctx, a.ID, b.ID, []string{})
	require.NoError(t, err)

	// Meanwhile b removes a.
	done := make(chan error, 1)
	go func() {
		_, _, err := NewStore(pool).SetRoles(ctx, b.ID, a.ID, []string{})
		done <- err
	}()

	select {
	case err := <-done:
		t.Fatalf("the second change finished while the first was open (err: %v); role changes aren't serialized", err)
	case <-time.After(300 * time.Millisecond):
	}
	require.NoError(t, first.Commit(ctx))

	err = <-done
	// Once a's change commits, b holds no roles at all, so b is refused.
	assert.ErrorIs(t, err, ErrNotAdmin)

	var left int64
	require.NoError(t, pool.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE roles @> '{superadmin}'`).Scan(&left))
	assert.EqualValues(t, 1, left)
}

func TestPgStoreSetPermissions(t *testing.T) {
	ctx := context.Background()
	tx := testTx(t)
	q := db.New(tx)
	store := NewStore(tx)
	imp := []string{constants.PermissionImpersonate}

	t.Run("superadmin grants impersonate to an admin, with history", func(t *testing.T) {
		super := createUser(t, q, constants.RoleSuperAdmin)
		admin := createUser(t, q, constants.RoleAdmin)

		result, err := store.SetPermissions(ctx, super.ID, admin.ID, imp)
		require.NoError(t, err)
		assert.True(t, result.Changed)
		assert.Equal(t, imp, result.User.Permissions)

		events, err := q.ListUserPermissionEvents(ctx, admin.ID)
		require.NoError(t, err)
		require.Len(t, events, 1)
		assert.Equal(t, "granted", events[0].Action)
		assert.Equal(t, super.ID, events[0].ActorID)

		again, err := store.SetPermissions(ctx, super.ID, admin.ID, imp)
		require.NoError(t, err)
		assert.False(t, again.Changed)
	})

	t.Run("only a superadmin can change permissions", func(t *testing.T) {
		admin := createUser(t, q, constants.RoleAdmin)
		other := createUser(t, q, constants.RoleAdmin)

		_, err := store.SetPermissions(ctx, admin.ID, other.ID, imp)
		assert.ErrorIs(t, err, ErrNotSuperadmin)
		_, err = store.SetPermissions(ctx, admin.ID, admin.ID, imp)
		assert.ErrorIs(t, err, ErrNotSuperadmin, "nor grant it to themselves")
	})

	t.Run("only admins can be given impersonate", func(t *testing.T) {
		super := createUser(t, q, constants.RoleSuperAdmin)
		teacher := createUser(t, q, constants.RoleTeacher)

		_, err := store.SetPermissions(ctx, super.ID, teacher.ID, imp)
		assert.ErrorIs(t, err, ErrPermissionRequiresAdmin)
	})

	t.Run("revoking ends the admin's running impersonations", func(t *testing.T) {
		super := createUser(t, q, constants.RoleSuperAdmin)
		admin := createUser(t, q, constants.RoleAdmin)
		student := createUser(t, q, constants.RoleStudent)
		_, err := store.SetPermissions(ctx, super.ID, admin.ID, imp)
		require.NoError(t, err)

		running, err := q.CreateImpersonationSession(ctx, db.CreateImpersonationSessionParams{
			ActorID: admin.ID, TargetID: student.ID, Reason: "bug report", TtlSeconds: 900,
		})
		require.NoError(t, err)

		result, err := store.SetPermissions(ctx, super.ID, admin.ID, []string{})
		require.NoError(t, err)
		assert.Equal(t, []pgtype.UUID{running.ID}, result.EndedImpersonations)
		assert.Empty(t, result.User.Permissions)
	})

	t.Run("unknown target is not found", func(t *testing.T) {
		super := createUser(t, q, constants.RoleSuperAdmin)
		missing := pgtype.UUID{Bytes: uuid.New(), Valid: true}

		_, err := store.SetPermissions(ctx, super.ID, missing, imp)
		assert.ErrorIs(t, err, pgx.ErrNoRows)
	})
}
