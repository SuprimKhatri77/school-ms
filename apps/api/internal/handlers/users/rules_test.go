package users

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
)

func TestDiffRoles(t *testing.T) {
	change := diffRoles(
		[]string{constants.RoleStudent, constants.RoleTeacher},
		[]string{constants.RoleAdmin, constants.RoleTeacher},
	)
	assert.Equal(t, []string{constants.RoleAdmin}, change.granted)
	assert.Equal(t, []string{constants.RoleStudent}, change.revoked)
	assert.False(t, change.empty())

	assert.True(t, diffRoles([]string{constants.RoleTeacher}, []string{constants.RoleTeacher}).empty())
	assert.True(t, diffRoles(nil, []string{}).empty())
}

func TestCheckRoleChange(t *testing.T) {
	admin := []string{constants.RoleAdmin}
	superadmin := []string{constants.RoleSuperAdmin}

	tests := []struct {
		name   string
		actor  []string
		change roleChange
		want   error
	}{
		{"admin grants teacher", admin, roleChange{granted: []string{constants.RoleTeacher}}, nil},
		{"admin revokes student", admin, roleChange{revoked: []string{constants.RoleStudent}}, nil},
		{"admin grants admin", admin, roleChange{granted: []string{constants.RoleAdmin}}, ErrPrivilegedRole},
		{"admin revokes admin", admin, roleChange{revoked: []string{constants.RoleAdmin}}, ErrPrivilegedRole},
		{"admin grants superadmin", admin, roleChange{granted: []string{constants.RoleSuperAdmin}}, ErrPrivilegedRole},
		{"superadmin grants admin", superadmin, roleChange{granted: []string{constants.RoleAdmin}}, nil},
		{"superadmin revokes superadmin", superadmin, roleChange{revoked: []string{constants.RoleSuperAdmin}}, nil},
		{"teacher grants anything", []string{constants.RoleTeacher}, roleChange{granted: []string{constants.RoleStudent}}, ErrNotAdmin},
		{"no roles", nil, roleChange{}, ErrNotAdmin},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.ErrorIs(t, checkRoleChange(tt.actor, tt.change), tt.want)
			if tt.want == nil {
				assert.NoError(t, checkRoleChange(tt.actor, tt.change))
			}
		})
	}
}
