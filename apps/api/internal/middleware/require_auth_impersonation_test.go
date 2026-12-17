package middleware

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

// markerRevoker holds revocation markers per user and per session, like Redis.
type markerRevoker struct {
	session.TokenRevoker
	cutoffs  map[string]time.Time
	sessions map[string]bool
}

func (r *markerRevoker) Revocations(_ context.Context, userID, sessionID string) (session.Revocations, error) {
	cutoff, ok := r.cutoffs[userID]
	return session.Revocations{Cutoff: cutoff, HasCutoff: ok, SessionRevoked: r.sessions[sessionID]}, nil
}

const (
	viewedUser    = "student-1"
	impSession    = "imp-1"
	impersonator  = "admin-1"
	adminSession  = "admin-session-1"
	impersonateAt = 1_900_000_000
)

func impersonationToken(t *testing.T, act *session.Impersonator) string {
	t.Helper()
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, session.AccessClaims{
		UserID:    viewedUser,
		SessionID: impSession,
		Roles:     []string{constants.RoleStudent},
		Act:       act,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(time.Unix(impersonateAt, 0)),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	}).SignedString([]byte(testAccessSecret))
	require.NoError(t, err)
	return token
}

// serveImpersonated sends method to a route behind RequireAuth, with the stop
// marker when allow is set, and reports the status and the context it saw.
func serveImpersonated(t *testing.T, revoker session.TokenRevoker, token, method string, allow bool) (int, *gin.Context) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	var seen *gin.Context
	handlers := []gin.HandlerFunc{}
	if allow {
		handlers = append(handlers, AllowWhileImpersonating())
	}
	handlers = append(handlers, RequireAuth(&config.Config{JWTAccessSecret: testAccessSecret}, revoker), func(c *gin.Context) {
		seen = c.Copy()
		c.Status(http.StatusOK)
	})
	r := gin.New()
	r.Handle(method, "/", handlers...)

	req := httptest.NewRequest(method, "/", nil)
	req.AddCookie(&http.Cookie{Name: session.AccessTokenCookie, Value: token})
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w.Code, seen
}

func TestRequireAuthImpersonation(t *testing.T) {
	act := &session.Impersonator{UserID: impersonator, SessionID: adminSession, Name: "Admin"}
	token := impersonationToken(t, act)
	clean := func() *markerRevoker {
		return &markerRevoker{cutoffs: map[string]time.Time{}, sessions: map[string]bool{}}
	}

	t.Run("reads go through as the viewed user, with the impersonator recorded", func(t *testing.T) {
		for _, method := range []string{http.MethodGet, http.MethodHead} {
			status, c := serveImpersonated(t, clean(), token, method, false)
			require.Equal(t, http.StatusOK, status, method)
			assert.Equal(t, viewedUser, c.GetString(constants.UserIDKey))
			assert.Equal(t, impersonator, c.GetString(constants.ImpersonatorIDKey))
			assert.Equal(t, impSession, c.GetString(constants.ImpersonationIDKey))
		}
	})

	t.Run("every write is refused", func(t *testing.T) {
		for _, method := range []string{http.MethodPost, http.MethodPut, http.MethodPatch, http.MethodDelete} {
			status, c := serveImpersonated(t, clean(), token, method, false)
			assert.Equal(t, http.StatusForbidden, status, method)
			assert.Nil(t, c, "%s must not reach the handler", method)
		}
	})

	t.Run("a route marked for it accepts the write", func(t *testing.T) {
		status, _ := serveImpersonated(t, clean(), token, http.MethodPost, true)
		assert.Equal(t, http.StatusOK, status)
	})

	t.Run("a normal token still writes", func(t *testing.T) {
		status, c := serveImpersonated(t, clean(), signToken(t, testAccessSecret, jwt.NewNumericDate(time.Now())), http.MethodPost, false)
		require.Equal(t, http.StatusOK, status)
		assert.Empty(t, c.GetString(constants.ImpersonatorIDKey))
	})

	revoked := map[string]func(r *markerRevoker){
		"the impersonation was stopped":       func(r *markerRevoker) { r.sessions[impSession] = true },
		"the impersonator logged out":         func(r *markerRevoker) { r.sessions[adminSession] = true },
		"the impersonator's roles changed":    func(r *markerRevoker) { r.cutoffs[impersonator] = time.Unix(impersonateAt+1, 0) },
		"the viewed user's roles changed":     func(r *markerRevoker) { r.cutoffs[viewedUser] = time.Unix(impersonateAt+1, 0) },
		"the impersonator logged out (allow)": func(r *markerRevoker) { r.sessions[adminSession] = true },
	}
	for name, revoke := range revoked {
		t.Run("rejected once "+name, func(t *testing.T) {
			r := clean()
			revoke(r)
			status, _ := serveImpersonated(t, r, token, http.MethodGet, name == "the impersonator logged out (allow)")
			assert.Equal(t, http.StatusUnauthorized, status)
		})
	}

	t.Run("an act claim without the impersonator's session is refused", func(t *testing.T) {
		status, _ := serveImpersonated(t, clean(), impersonationToken(t, &session.Impersonator{UserID: impersonator}), http.MethodGet, false)
		assert.Equal(t, http.StatusUnauthorized, status)
	})
}
