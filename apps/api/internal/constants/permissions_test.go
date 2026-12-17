package constants

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestCanImpersonate(t *testing.T) {
	imp := []string{PermissionImpersonate}
	cases := []struct {
		name        string
		roles       []string
		permissions []string
		want        bool
	}{
		{"superadmin without a grant", []string{RoleAdmin, RoleSuperAdmin}, nil, true},
		{"admin with the grant", []string{RoleAdmin}, imp, true},
		{"admin without the grant", []string{RoleAdmin}, nil, false},
		{"grant without the admin role", []string{RoleTeacher}, imp, false},
		{"no roles", nil, imp, false},
	}
	for _, tc := range cases {
		assert.Equal(t, tc.want, CanImpersonate(tc.roles, tc.permissions), tc.name)
	}
}

func TestMayImpersonateTarget(t *testing.T) {
	super := []string{RoleAdmin, RoleSuperAdmin}
	admin := []string{RoleAdmin}
	cases := []struct {
		name          string
		actor, target []string
		want          bool
	}{
		{"superadmin views a student", super, []string{RoleStudent}, true},
		{"superadmin views an admin", super, admin, true},
		{"superadmin can't view a superadmin", super, super, false},
		{"admin views a teacher", admin, []string{RoleTeacher}, true},
		{"admin views a user with no roles", admin, nil, true},
		{"admin can't view an admin", admin, admin, false},
		{"admin can't view an admin who also teaches", admin, []string{RoleAdmin, RoleTeacher}, false},
		{"admin can't view a superadmin", admin, []string{RoleSuperAdmin}, false},
	}
	for _, tc := range cases {
		assert.Equal(t, tc.want, MayImpersonateTarget(tc.actor, tc.target), tc.name)
	}
}
