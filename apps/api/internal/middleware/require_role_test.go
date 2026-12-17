package middleware

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
)

func TestRequireRole(t *testing.T) {
	gin.SetMode(gin.TestMode)

	tests := []struct {
		roles []string
		want  int
	}{
		{[]string{constants.RoleAdmin}, http.StatusOK},
		{[]string{constants.RoleSuperAdmin}, http.StatusOK},
		{[]string{constants.RoleStudent, constants.RoleAdmin}, http.StatusOK},
		{[]string{constants.RoleTeacher}, http.StatusForbidden},
		{[]string{}, http.StatusForbidden},
		{nil, http.StatusForbidden},
	}

	for _, tt := range tests {
		t.Run(strings.Join(tt.roles, ","), func(t *testing.T) {
			r := gin.New()
			r.GET("/",
				func(c *gin.Context) {
					if tt.roles != nil {
						c.Set(constants.RolesKey, tt.roles)
					}
				},
				RequireRole(constants.AdminRoles...),
				func(c *gin.Context) { c.Status(http.StatusOK) },
			)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/", nil))
			assert.Equal(t, tt.want, w.Code)
		})
	}
}
