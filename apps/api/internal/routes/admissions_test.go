package routes

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/admissions"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

func admissionsRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	// The handler has no database: a request that gets past the guards panics
	// into a 500, which the "allowed" checks rely on.
	r.Use(gin.CustomRecovery(func(c *gin.Context, _ any) { c.AbortWithStatus(http.StatusInternalServerError) }))
	setupAdmissionRoutes(r.Group(APIPrefix), admissions.NewHandler(nil, nil, nil, nil, nil, nil, nil),
		middleware.RequireAuth(&config.Config{JWTAccessSecret: testSecret}, noRevocations{}))
	return r
}

// TestAdmissionAdminRoutesDenyOtherRoles sends every admin admission route as
// each role that may not use it, and expects a 403 before any handler runs,
// and a 401 without a token.
func TestAdmissionAdminRoutesDenyOtherRoles(t *testing.T) {
	r := admissionsRouter()
	denied := [][]string{{}, {constants.RoleTeacher}, {constants.RoleStudent}, {constants.RoleGuardian},
		{constants.RoleApplicant}, {constants.RoleTeacher, constants.RoleStudent, constants.RoleGuardian, constants.RoleApplicant}}
	allowed := [][]string{{constants.RoleAdmin}, {constants.RoleSuperAdmin}}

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
		if !strings.HasPrefix(route.Path, APIPrefix+"/admin/") {
			continue
		}
		counted++
		path := strings.ReplaceAll(route.Path, ":id", "33333333-3333-4333-8333-333333333333")
		path = strings.ReplaceAll(path, ":documentId", "33333333-3333-4333-8333-333333333333")
		name := route.Method + " " + route.Path

		assert.Equal(t, http.StatusUnauthorized, send(route.Method, path, ""), "%s without a token", name)
		for _, roles := range denied {
			assert.Equal(t, http.StatusForbidden, send(route.Method, path, accessToken(t, roles...)), "%s as %v", name, roles)
		}
		for _, roles := range allowed {
			status := send(route.Method, path, accessToken(t, roles...))
			assert.NotContains(t, []int{http.StatusUnauthorized, http.StatusForbidden}, status, "%s as %v", name, roles)
		}
	}
	assert.Equal(t, 14, counted)
}

// TestPublicAdmissionRoutes checks the public list and detail need no sign-in.
func TestPublicAdmissionRoutes(t *testing.T) {
	r := admissionsRouter()
	for _, path := range []string{
		APIPrefix + "/admission-rounds",
		APIPrefix + "/admission-rounds/33333333-3333-4333-8333-333333333333",
	} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		require.Equal(t, http.StatusInternalServerError, w.Code, "%s reached the handler without a token", path)
	}
}

// TestApplicantRoutes checks the applicant endpoints need a sign-in and nothing
// else: a user with no role, and one with any other, gets past the guards.
func TestApplicantRoutes(t *testing.T) {
	r := admissionsRouter()
	const id = "33333333-3333-4333-8333-333333333333"
	routes := []struct{ method, path string }{
		{http.MethodPost, "/admission-rounds/" + id + "/applications"},
		{http.MethodGet, "/applications"},
		{http.MethodGet, "/applications/" + id},
		{http.MethodPut, "/applications/" + id},
		{http.MethodDelete, "/applications/" + id},
		{http.MethodPost, "/applications/" + id + "/submit"},
		{http.MethodPost, "/applications/" + id + "/withdraw"},
		{http.MethodPut, "/applications/" + id + "/documents/" + id},
		{http.MethodDelete, "/applications/" + id + "/documents/" + id},
		{http.MethodGet, "/applications/" + id + "/documents/" + id + "/link"},
	}

	send := func(method, path, token string) int {
		req := httptest.NewRequest(method, APIPrefix+path, strings.NewReader("{}"))
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.AddCookie(&http.Cookie{Name: session.AccessTokenCookie, Value: token})
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}

	for _, route := range routes {
		name := route.method + " " + route.path
		assert.Equal(t, http.StatusUnauthorized, send(route.method, route.path, ""), "%s without a token", name)
		for _, roles := range [][]string{{}, {constants.RoleStudent}, {constants.RoleApplicant}, {constants.RoleAdmin}} {
			status := send(route.method, route.path, accessToken(t, roles...))
			assert.NotContains(t, []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound}, status, "%s as %v", name, roles)
		}
	}
}

// TestOwnLimitRoutesAreRoutes checks each route the global body limit and
// timeout leave out is a real one, so a rename can't leave the upload limited
// to the global 1 MB, or a stale entry exempt another route.
func TestOwnLimitRoutesAreRoutes(t *testing.T) {
	registered := map[string]bool{}
	for _, router := range []*gin.Engine{admissionsRouter(), assignmentsRouter()} {
		for _, route := range router.Routes() {
			registered[route.Method+" "+route.Path] = true
		}
	}
	for _, route := range OwnLimitRoutes {
		assert.True(t, registered[route], "%s isn't a route", route)
	}
}
