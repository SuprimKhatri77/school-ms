package users

import (
	"context"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// Store is the database access the users handlers need. Handler tests use fakes.
type Store interface {
	ListUsers(ctx context.Context, params db.ListUsersParams) ([]db.ListUsersRow, error)
	CountUsers(ctx context.Context, params db.CountUsersParams) (int64, error)
	GetUserByID(ctx context.Context, id pgtype.UUID) (db.User, error)
	ListUserRoleEvents(ctx context.Context, userID pgtype.UUID) ([]db.ListUserRoleEventsRow, error)
	// SetRoles replaces the target's roles if the actor may make that change. It
	// returns the user and whether anything changed.
	SetRoles(ctx context.Context, actorID, targetID pgtype.UUID, roles []string) (db.User, bool, error)
	ListUserPermissionEvents(ctx context.Context, userID pgtype.UUID) ([]db.ListUserPermissionEventsRow, error)
	// SetPermissions replaces the target's permissions if the actor may.
	SetPermissions(ctx context.Context, actorID, targetID pgtype.UUID, permissions []string) (PermissionsResult, error)
}

// PermissionsResult is what SetPermissions did.
type PermissionsResult struct {
	User    db.User
	Changed bool
	// EndedImpersonations are the target's impersonations cut short because
	// they lost impersonate; their tokens still need revoking.
	EndedImpersonations []pgtype.UUID
}

// Conn is a database connection that can also begin transactions. A
// *pgxpool.Pool is the usual one; tests pass a pgx.Tx so their writes roll back.
type Conn interface {
	db.DBTX
	database.TxStarter
}

// PgStore is the real Store: single queries come from the embedded *db.Queries,
// and SetRoles uses the connection for its transaction.
type PgStore struct {
	*db.Queries
	conn Conn
}

func NewStore(conn Conn) *PgStore {
	return &PgStore{Queries: db.New(conn), conn: conn}
}

var _ Store = (*PgStore)(nil)

// SetRoles checks and applies a role change in one transaction. The actor's
// roles are read from the database rather than trusted from their token, so an
// admin demoted a minute ago can't still hand out roles.
func (s *PgStore) SetRoles(ctx context.Context, actorID, targetID pgtype.UUID, roles []string) (db.User, bool, error) {
	roles = constants.NormalizeRoles(roles)

	var user db.User
	var changed bool
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if err := q.AcquireRoleChangeLock(ctx); err != nil {
			return fmt.Errorf("lock role changes: %w", err)
		}

		actor, err := q.GetUserByID(ctx, actorID)
		if err != nil {
			return fmt.Errorf("load actor: %w", err)
		}

		// pgx.ErrNoRows passes through, so the handler can answer 404.
		target, err := q.GetUserByIDForUpdate(ctx, targetID)
		if err != nil {
			return err
		}

		change := diffRoles(target.Roles, roles)
		if err := checkRoleChange(actor.Roles, change); err != nil {
			return err
		}
		if change.empty() {
			user = target
			return nil
		}

		if slices.Contains(change.revoked, constants.RoleSuperAdmin) {
			count, err := q.CountSuperadmins(ctx)
			if err != nil {
				return fmt.Errorf("count superadmins: %w", err)
			}
			if count <= 1 {
				return ErrLastSuperadmin
			}
		}

		user, err = q.SetUserRoles(ctx, db.SetUserRolesParams{ID: targetID, Roles: roles})
		if err != nil {
			return fmt.Errorf("set roles: %w", err)
		}
		if err := insertEvents(ctx, q, targetID, actorID, "granted", change.granted); err != nil {
			return err
		}
		if err := insertEvents(ctx, q, targetID, actorID, "revoked", change.revoked); err != nil {
			return err
		}
		changed = true
		return nil
	})
	if err != nil {
		return db.User{}, false, err
	}
	return user, changed, nil
}

func insertEvents(ctx context.Context, q *db.Queries, userID, actorID pgtype.UUID, action string, roles []string) error {
	if len(roles) == 0 {
		return nil
	}
	err := q.InsertUserRoleEvents(ctx, db.InsertUserRoleEventsParams{
		UserID:  userID,
		Action:  action,
		ActorID: actorID,
		Roles:   roles,
	})
	if err != nil {
		return fmt.Errorf("record %s roles: %w", action, err)
	}
	return nil
}

// SetPermissions checks and applies a permission change in one transaction,
// under the same lock as role changes, with the actor read from the database.
func (s *PgStore) SetPermissions(ctx context.Context, actorID, targetID pgtype.UUID, permissions []string) (PermissionsResult, error) {
	permissions = constants.NormalizeRoles(permissions)

	var result PermissionsResult
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if err := q.AcquireRoleChangeLock(ctx); err != nil {
			return fmt.Errorf("lock role changes: %w", err)
		}

		actor, err := q.GetUserByID(ctx, actorID)
		if err != nil {
			return fmt.Errorf("load actor: %w", err)
		}
		if !constants.HasAnyRole(actor.Roles, constants.RoleSuperAdmin) {
			return ErrNotSuperadmin
		}

		// pgx.ErrNoRows passes through, so the handler can answer 404.
		target, err := q.GetUserByIDForUpdate(ctx, targetID)
		if err != nil {
			return err
		}

		change := diffRoles(target.Permissions, permissions)
		if slices.Contains(change.granted, constants.PermissionImpersonate) &&
			!constants.HasAnyRole(target.Roles, constants.RoleAdmin) {
			return ErrPermissionRequiresAdmin
		}
		if change.empty() {
			result.User = target
			return nil
		}

		if result.User, err = q.SetUserPermissions(ctx, db.SetUserPermissionsParams{ID: targetID, Permissions: permissions}); err != nil {
			return fmt.Errorf("set permissions: %w", err)
		}
		for action, changed := range map[string][]string{"granted": change.granted, "revoked": change.revoked} {
			if len(changed) == 0 {
				continue
			}
			if err := q.InsertUserPermissionEvents(ctx, db.InsertUserPermissionEventsParams{
				UserID: targetID, Action: action, ActorID: actorID, Permissions: changed,
			}); err != nil {
				return fmt.Errorf("record %s permissions: %w", action, err)
			}
		}
		// A superadmin can impersonate without the permission, so only an
		// admin's sessions end with it.
		if slices.Contains(change.revoked, constants.PermissionImpersonate) &&
			!constants.CanImpersonate(result.User.Roles, result.User.Permissions) {
			if result.EndedImpersonations, err = q.EndActiveImpersonations(ctx, db.EndActiveImpersonationsParams{
				ActorID: targetID, EndReason: pgtype.Text{String: "permission_revoked", Valid: true},
			}); err != nil {
				return fmt.Errorf("end impersonations: %w", err)
			}
		}
		result.Changed = true
		return nil
	})
	if err != nil {
		return PermissionsResult{}, err
	}
	return result, nil
}
