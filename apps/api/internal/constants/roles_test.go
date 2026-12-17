package constants

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestIsValidRole(t *testing.T) {
	tests := []struct {
		role string
		want bool
	}{
		{RoleAdmin, true},
		{RoleSuperAdmin, true},
		{RoleTeacher, true},
		{RoleStudent, true},
		{RoleGuardian, true},
		{RoleApplicant, true},
		{"", false},
		{"member", false},
		{"Admin", false},
	}

	for _, tt := range tests {
		require.Equal(t, tt.want, IsValidRole(tt.role), "IsValidRole(%q)", tt.role)
	}
}

func TestValidRolesAreSorted(t *testing.T) {
	// The database stores sorted sets, and this list mirrors its constraint.
	require.Equal(t, NormalizeRoles(ValidRoles), ValidRoles)
}

func TestAllValidRoles(t *testing.T) {
	require.True(t, AllValidRoles(nil))
	require.True(t, AllValidRoles([]string{RoleTeacher, RoleAdmin}))
	require.False(t, AllValidRoles([]string{RoleTeacher, "root"}))
}

func TestHasAnyRole(t *testing.T) {
	held := []string{RoleStudent, RoleTeacher}
	require.True(t, HasAnyRole(held, RoleAdmin, RoleTeacher))
	require.False(t, HasAnyRole(held, AdminRoles...))
	require.False(t, HasAnyRole(nil, RoleStudent))
	require.False(t, HasAnyRole(held), "no wanted roles never matches")
}

func TestNormalizeRoles(t *testing.T) {
	require.Equal(t, []string{RoleAdmin, RoleTeacher}, NormalizeRoles([]string{RoleTeacher, RoleAdmin, RoleTeacher}))

	empty := NormalizeRoles(nil)
	require.NotNil(t, empty)
	require.Empty(t, empty)

	in := []string{RoleTeacher, RoleAdmin}
	NormalizeRoles(in)
	require.Equal(t, []string{RoleTeacher, RoleAdmin}, in, "the input is not modified")
}
