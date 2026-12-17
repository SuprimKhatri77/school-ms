package routes

import (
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
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/impersonation"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/users"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

// TestImpersonationTokenIsReadOnly sends every write route with an
// impersonation token for an admin, and expects each to be refused before its
// handler runs, except stopping the impersonation. The handlers have no
// database, so one that runs panics into a 500. The public auth routes don't
// run RequireAuth at all, so they're listed and skipped.
func TestImpersonationTokenIsReadOnly(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(gin.CustomRecovery(func(c *gin.Context, _ any) { c.AbortWithStatus(http.StatusInternalServerError) }))
	requireAuth := middleware.RequireAuth(&config.Config{JWTAccessSecret: testSecret}, noRevocations{})
	api := r.Group(APIPrefix)
	setupAcademicRoutes(api, academics.NewHandler(nil), requireAuth)
	setupImpersonationRoutes(api, &impersonation.Handler{}, requireAuth)
	setupUserRoutes(api, &users.Handler{}, requireAuth)
	setupAuthRoutes(api, Deps{Config: &config.Config{}}, requireAuth)
	public := map[string]bool{}
	for _, p := range []string{"login", "register", "verify-email", "resend-verification", "forgot-password", "reset-password", "logout", "refresh"} {
		public[APIPrefix+"/auth/"+p] = true
	}

	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, session.AccessClaims{
		UserID:    "11111111-1111-4111-8111-111111111111",
		SessionID: "33333333-3333-4333-8333-333333333333",
		Roles:     []string{constants.RoleAdmin},
		Act: &session.Impersonator{
			UserID:    "44444444-4444-4444-8444-444444444444",
			SessionID: "22222222-2222-4222-8222-222222222222",
		},
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	}).SignedString([]byte(testSecret))
	require.NoError(t, err)

	send := func(method, path string) int {
		req := httptest.NewRequest(method, path, nil)
		req.AddCookie(&http.Cookie{Name: session.AccessTokenCookie, Value: token})
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}

	writes, skipped := 0, 0
	swept := map[string]bool{}
	for _, route := range r.Routes() {
		if route.Method == http.MethodGet {
			continue
		}
		path := strings.ReplaceAll(route.Path, ":id", "33333333-3333-4333-8333-333333333333")
		if route.Path == APIPrefix+"/impersonation/stop" {
			assert.NotContains(t, []int{http.StatusUnauthorized, http.StatusForbidden}, send(route.Method, path), "stop must stay open")
			continue
		}
		if public[route.Path] {
			skipped++
			continue
		}
		writes++
		swept[route.Path] = true
		assert.Equal(t, http.StatusForbidden, send(route.Method, path), "%s %s", route.Method, route.Path)
	}
	assert.Greater(t, writes, 20, "the sweep found the write routes")
	assert.Equal(t, len(public), skipped, "every public route listed still exists")
	for _, path := range []string{"/auth/logout-all", "/admin/users/:id/roles", "/admin/users/:id/permissions", "/admin/impersonations"} {
		assert.True(t, swept[APIPrefix+path], "%s was swept", path)
	}
	assert.Equal(t, http.StatusInternalServerError, send(http.MethodGet, APIPrefix+"/admin/subjects"), "reads reach the handler")
	assert.Equal(t, http.StatusInternalServerError, send(http.MethodGet, APIPrefix+"/admin/users"), "reads reach the handler")
}
