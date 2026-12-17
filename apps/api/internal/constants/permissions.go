package constants

import "slices"

// Permissions are abilities granted to individual users on top of their roles.
const (
	// PermissionImpersonate lets an admin view the app as another user,
	// read-only. Superadmins have it without a grant.
	PermissionImpersonate = "impersonate"
)

// ValidPermissions are the permissions a user can hold. Keep it in step with the
// users_permissions_known constraint and PermissionSchema in @repo/types.
var ValidPermissions = []string{PermissionImpersonate}

// CanImpersonate reports whether a user holding roles and permissions may start
// an impersonation: a superadmin, or an admin granted the permission.
func CanImpersonate(roles, permissions []string) bool {
	if HasAnyRole(roles, RoleSuperAdmin) {
		return true
	}
	return HasAnyRole(roles, RoleAdmin) && slices.Contains(permissions, PermissionImpersonate)
}

// MayImpersonateTarget reports whether someone holding actorRoles may view the
// app as a user holding targetRoles. Nobody can impersonate a superadmin, and
// only a superadmin can impersonate an admin, so impersonation never reaches
// above the impersonator.
func MayImpersonateTarget(actorRoles, targetRoles []string) bool {
	if HasAnyRole(targetRoles, RoleSuperAdmin) {
		return false
	}
	if HasAnyRole(targetRoles, RoleAdmin) {
		return HasAnyRole(actorRoles, RoleSuperAdmin)
	}
	return true
}
