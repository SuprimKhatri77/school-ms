package users

import (
	"errors"
	"slices"

	"github.com/suprimkhatri77/school-ms/api/internal/constants"
)

var (
	// ErrNotAdmin means the actor no longer has admin access in the database,
	// although their access token still said so.
	ErrNotAdmin = errors.New("actor is not an admin")
	// ErrPrivilegedRole means a plain admin tried to grant or revoke admin or
	// superadmin, which only a superadmin may do.
	ErrPrivilegedRole = errors.New("only a superadmin can change admin roles")
	// ErrLastSuperadmin means the change would leave the installation without a
	// superadmin, and so without anyone able to make admins.
	ErrLastSuperadmin = errors.New("cannot remove the last superadmin")
	// ErrNotSuperadmin means the actor tried to change permissions, which only
	// a superadmin may do.
	ErrNotSuperadmin = errors.New("only a superadmin can change permissions")
	// ErrPermissionRequiresAdmin means impersonate was granted to someone who
	// isn't an admin, who couldn't use it.
	ErrPermissionRequiresAdmin = errors.New("only admins can hold impersonate")
)

// roleChange is the difference between a user's roles before and after.
type roleChange struct {
	granted []string
	revoked []string
}

func diffRoles(before, after []string) roleChange {
	var change roleChange
	for _, role := range after {
		if !slices.Contains(before, role) {
			change.granted = append(change.granted, role)
		}
	}
	for _, role := range before {
		if !slices.Contains(after, role) {
			change.revoked = append(change.revoked, role)
		}
	}
	return change
}

func (c roleChange) empty() bool {
	return len(c.granted) == 0 && len(c.revoked) == 0
}

// checkRoleChange decides whether an actor holding actorRoles may make change.
// The last-superadmin rule needs a database count, so the store checks it.
func checkRoleChange(actorRoles []string, change roleChange) error {
	if !constants.HasAnyRole(actorRoles, constants.AdminRoles...) {
		return ErrNotAdmin
	}
	touchesPrivileged := constants.HasAnyRole(change.granted, constants.PrivilegedRoles...) ||
		constants.HasAnyRole(change.revoked, constants.PrivilegedRoles...)
	if touchesPrivileged && !constants.HasAnyRole(actorRoles, constants.RoleSuperAdmin) {
		return ErrPrivilegedRole
	}
	return nil
}
