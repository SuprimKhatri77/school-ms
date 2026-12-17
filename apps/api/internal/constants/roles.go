package constants

import (
	"slices"
)

// A user holds any number of these at once, for example an admin who also teaches.
// A user with none is an account that has signed up but has no access yet.
const (
	// RoleSuperAdmin owns the installation: the only role that can make or remove
	// admins and superadmins.
	RoleSuperAdmin = "superadmin"
	// RoleAdmin runs the school: academic setup, users, admissions, fees.
	RoleAdmin     = "admin"
	RoleTeacher   = "teacher"
	RoleStudent   = "student"
	RoleGuardian  = "guardian"
	RoleApplicant = "applicant"
)

// ValidRoles are the roles a user can hold. Keep it in step with the
// users_roles_known constraint and UserRoleSchema in @repo/types.
var ValidRoles = []string{RoleAdmin, RoleApplicant, RoleGuardian, RoleStudent, RoleSuperAdmin, RoleTeacher}

// AdminRoles may use the admin area. A superadmin is an admin with extra powers.
var AdminRoles = []string{RoleAdmin, RoleSuperAdmin}

// PrivilegedRoles can only be granted or revoked by a superadmin.
var PrivilegedRoles = []string{RoleAdmin, RoleSuperAdmin}

func IsValidRole(role string) bool {
	return slices.Contains(ValidRoles, role)
}

// AllValidRoles reports whether every role is known.
func AllValidRoles(roles []string) bool {
	for _, role := range roles {
		if !IsValidRole(role) {
			return false
		}
	}
	return true
}

// HasAnyRole reports whether held includes at least one of wanted.
func HasAnyRole(held []string, wanted ...string) bool {
	for _, role := range wanted {
		if slices.Contains(held, role) {
			return true
		}
	}
	return false
}

// NormalizeRoles returns the roles sorted and without duplicates, the form the
// database stores. It never returns nil, so an empty set is stored as {}.
func NormalizeRoles(roles []string) []string {
	out := make([]string, 0, len(roles))
	out = append(out, roles...)
	slices.Sort(out)
	return slices.Compact(out)
}
