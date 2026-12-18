package routes

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/assignments"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

func assignmentsRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	// The handler has no database: a request that gets past the guards panics
	// into a 500, which the "allowed" check relies on.
	r.Use(gin.CustomRecovery(func(c *gin.Context, _ any) { c.AbortWithStatus(http.StatusInternalServerError) }))
	setupAssignmentRoutes(r.Group(APIPrefix), assignments.NewHandler(nil, nil, nil, nil, nil, nil),
		middleware.RequireAuth(&config.Config{JWTAccessSecret: testSecret}, noRevocations{}))
	return r
}

// TestAssignmentRoutesDenyOtherRoles sends every teacher assignment route
// without a token (401), as each role that isn't a teacher (403), and as a
// teacher, who gets past the guards to the handler.
func TestAssignmentRoutesDenyOtherRoles(t *testing.T) {
	r := assignmentsRouter()
	denied := [][]string{{}, {constants.RoleAdmin, constants.RoleSuperAdmin}, {constants.RoleStudent},
		{constants.RoleGuardian}, {constants.RoleApplicant}}

	send := func(method, path, token string) int {
		req := httptest.NewRequest(method, path, strings.NewReader("{}"))
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.AddCookie(&http.Cookie{Name: session.AccessTokenCookie, Value: token})
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}

	counted := 0
	for _, route := range r.Routes() {
		if !strings.HasPrefix(route.Path, APIPrefix+"/teacher/") {
			continue
		}
		counted++
		path := strings.ReplaceAll(route.Path, ":id", "33333333-3333-4333-8333-333333333333")
		path = strings.ReplaceAll(path, ":fileId", "44444444-4444-4444-8444-444444444444")
		path = strings.ReplaceAll(path, ":studentId", "55555555-5555-4555-8555-555555555555")
		name := route.Method + " " + route.Path

		assert.Equal(t, http.StatusUnauthorized, send(route.Method, path, ""), "%s without a token", name)
		for _, roles := range denied {
			assert.Equal(t, http.StatusForbidden, send(route.Method, path, accessToken(t, roles...)), "%s as %v", name, roles)
		}
		status := send(route.Method, path, accessToken(t, constants.RoleTeacher))
		assert.NotContains(t, []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound}, status, "%s as a teacher", name)
	}

	// Guards against the loop testing nothing, such as after a prefix change.
	assert.Equal(t, 17, counted)
}

// TestAssignmentRoutesShareTeacherPrefix mounts the academics and assignments
// teacher routes on one router, as Setup does: gin panics if their paths
// conflict.
func TestAssignmentRoutesShareTeacherPrefix(t *testing.T) {
	assert.NotPanics(t, func() {
		r := gin.New()
		setupAcademicRoutes(r.Group(APIPrefix), nil, noopAuth)
		setupAssignmentRoutes(r.Group(APIPrefix), assignments.NewHandler(nil, nil, nil, nil, nil, nil), noopAuth)
	})
}

func noopAuth(*gin.Context) {}

// TestStudentAssignmentRoutesDenyOtherRoles sends every student assignment
// route without a token (401), as each role that isn't a student (403), and as
// a student, who gets past the guards to the handler.
func TestStudentAssignmentRoutesDenyOtherRoles(t *testing.T) {
	r := assignmentsRouter()
	denied := [][]string{{}, {constants.RoleAdmin, constants.RoleSuperAdmin}, {constants.RoleTeacher},
		{constants.RoleGuardian}, {constants.RoleApplicant}}

	send := func(method, path, token string) int {
		req := httptest.NewRequest(method, path, strings.NewReader("{}"))
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.AddCookie(&http.Cookie{Name: session.AccessTokenCookie, Value: token})
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}

	counted := 0
	for _, route := range r.Routes() {
		if !strings.HasPrefix(route.Path, APIPrefix+"/student/") {
			continue
		}
		counted++
		path := strings.ReplaceAll(route.Path, ":id", "33333333-3333-4333-8333-333333333333")
		path = strings.ReplaceAll(path, ":fileId", "44444444-4444-4444-8444-444444444444")
		path = strings.ReplaceAll(path, ":studentId", "55555555-5555-4555-8555-555555555555")
		name := route.Method + " " + route.Path

		assert.Equal(t, http.StatusUnauthorized, send(route.Method, path, ""), "%s without a token", name)
		for _, roles := range denied {
			assert.Equal(t, http.StatusForbidden, send(route.Method, path, accessToken(t, roles...)), "%s as %v", name, roles)
		}
		status := send(route.Method, path, accessToken(t, constants.RoleStudent))
		assert.NotContains(t, []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound}, status, "%s as a student", name)
	}

	assert.Equal(t, 9, counted)
}
