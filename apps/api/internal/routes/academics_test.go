package routes

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/academics"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

const testSecret = "routes-test-secret"

// noRevocations is a token revoker that has revoked nothing.
type noRevocations struct{}

func (noRevocations) RevokeTokensBefore(context.Context, string, time.Time, time.Duration) error {
	return nil
}
func (noRevocations) RevokeSession(context.Context, string, time.Duration) error { return nil }
func (noRevocations) Revocations(context.Context, string, string) (session.Revocations, error) {
	return session.Revocations{}, nil
}

func accessToken(t *testing.T, roles ...string) string {
	t.Helper()
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, session.AccessClaims{
		UserID:    "11111111-1111-4111-8111-111111111111",
		SessionID: "22222222-2222-4222-8222-222222222222",
		Roles:     constants.NormalizeRoles(roles),
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	}).SignedString([]byte(testSecret))
	require.NoError(t, err)
	return token
}

// TestAcademicRoutesDenyOtherRoles sends every academic route, as each role
// that may not use it, and expects a 403 before any handler runs. A route added
// to the wrong group, or without its guard, fails here. The handler has no
// database: a request that gets past the guards panics into a 500, which the
// "allowed" checks rely on to prove the guard isn't refusing everyone.
func TestAcademicRoutesDenyOtherRoles(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(gin.CustomRecovery(func(c *gin.Context, _ any) { c.AbortWithStatus(http.StatusInternalServerError) }))
	setupAcademicRoutes(r.Group(APIPrefix), academics.NewHandler(nil),
		middleware.RequireAuth(&config.Config{JWTAccessSecret: testSecret}, noRevocations{}))

	areas := []struct {
		prefix  string
		allowed [][]string
		denied  [][]string
	}{
		{
			prefix:  APIPrefix + "/admin/",
			allowed: [][]string{{constants.RoleAdmin}, {constants.RoleSuperAdmin}},
			denied: [][]string{{}, {constants.RoleTeacher}, {constants.RoleStudent}, {constants.RoleGuardian},
				{constants.RoleApplicant}, {constants.RoleTeacher, constants.RoleStudent, constants.RoleGuardian, constants.RoleApplicant}},
		},
		{
			prefix:  APIPrefix + "/teacher/",
			allowed: [][]string{{constants.RoleTeacher}},
			denied: [][]string{{}, {constants.RoleAdmin, constants.RoleSuperAdmin}, {constants.RoleStudent},
				{constants.RoleGuardian}, {constants.RoleApplicant}},
		},
		{
			prefix:  APIPrefix + "/student/",
			allowed: [][]string{{constants.RoleStudent}},
			denied: [][]string{{}, {constants.RoleAdmin, constants.RoleSuperAdmin}, {constants.RoleTeacher},
				{constants.RoleGuardian}, {constants.RoleApplicant}},
		},
	}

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

	counted := map[string]int{}
	for _, route := range r.Routes() {
		for _, area := range areas {
			if !strings.HasPrefix(route.Path, area.prefix) {
				continue
			}
			counted[area.prefix]++
			path := strings.ReplaceAll(route.Path, ":id", "33333333-3333-4333-8333-333333333333")
			name := route.Method + " " + route.Path

			assert.Equal(t, http.StatusUnauthorized, send(route.Method, path, ""), "%s without a token", name)
			for _, roles := range area.denied {
				assert.Equal(t, http.StatusForbidden, send(route.Method, path, accessToken(t, roles...)), "%s as %v", name, roles)
			}
			for _, roles := range area.allowed {
				status := send(route.Method, path, accessToken(t, roles...))
				assert.NotContains(t, []int{http.StatusUnauthorized, http.StatusForbidden}, status, "%s as %v", name, roles)
			}
		}
	}

	// Guards against the loop testing nothing, such as after a prefix change.
	assert.GreaterOrEqual(t, counted[APIPrefix+"/admin/"], 30)
	assert.Equal(t, 2, counted[APIPrefix+"/teacher/"])
	assert.Equal(t, 1, counted[APIPrefix+"/student/"])
}

// TestPublicInstitutionRoute checks the one academic route that needs no
// sign-in stays public.
func TestPublicInstitutionRoute(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(gin.CustomRecovery(func(c *gin.Context, _ any) { c.AbortWithStatus(http.StatusInternalServerError) }))
	setupAcademicRoutes(r.Group(APIPrefix), academics.NewHandler(nil),
		middleware.RequireAuth(&config.Config{JWTAccessSecret: testSecret}, noRevocations{}))

	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, APIPrefix+"/institution", nil))
	assert.Equal(t, http.StatusInternalServerError, w.Code, "reached the handler without a token")
}
