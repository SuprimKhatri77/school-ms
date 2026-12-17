package middleware

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

// revocationCheckTimeout keeps a slow Redis from delaying every authenticated request.
const revocationCheckTimeout = 200 * time.Millisecond

func RequireAuth(cfg *config.Config, revoker session.TokenRevoker) gin.HandlerFunc {
	return func(c *gin.Context) {
		accessToken, err := c.Cookie(session.AccessTokenCookie)
		if err != nil {
			rlog.Warn(c, "missing access token")

			response.Abort(c, http.StatusUnauthorized, constants.TokenNotProvided, "Missing access token")
			return
		}

		claims, err := session.ParseAccess(accessToken, cfg.JWTAccessSecret)
		if err != nil {
			rlog.Warn(c, "invalid access token", "error", err)

			response.Abort(c, http.StatusUnauthorized, constants.InvalidToken, "Invalid access token")
			return
		}

		if !constants.AllValidRoles(claims.Roles) {
			rlog.Warn(c, "invalid role in claims", "user_id", claims.UserID, "roles", claims.Roles)

			response.Abort(c, http.StatusUnauthorized, constants.Unauthorized, "Invalid token claims")
			return
		}

		if tokenRevoked(c, revoker, claims.UserID, claims.SessionID, claims) {
			rlog.Warn(c, "revoked access token", "user_id", claims.UserID, "session_id", claims.SessionID)

			response.Abort(c, http.StatusUnauthorized, constants.InvalidToken, "Invalid access token")
			return
		}

		c.Set(constants.UserIDKey, claims.UserID)
		c.Set(constants.RolesKey, constants.NormalizeRoles(claims.Roles))
		c.Set(constants.SessionIDKey, claims.SessionID)

		if act := claims.Act; act != nil {
			// The impersonator logging out, being demoted or losing the
			// permission ends the impersonation as well.
			if tokenRevoked(c, revoker, act.UserID, act.SessionID, claims) {
				rlog.Warn(c, "impersonator's access revoked", "user_id", claims.UserID, "impersonator_id", act.UserID)

				response.Abort(c, http.StatusUnauthorized, constants.InvalidToken, "Invalid access token")
				return
			}
			c.Set(constants.ImpersonatorIDKey, act.UserID)
			c.Set(constants.ImpersonationIDKey, claims.SessionID)

			if !readOnlyMethods[c.Request.Method] && !c.GetBool(constants.AllowWhileImpersonatingKey) {
				rlog.Warn(c, "write refused while impersonating")

				response.Abort(c, http.StatusForbidden, constants.ImpersonationReadOnly, "You're viewing as another user, so changes are turned off")
				return
			}
		}

		rlog.Debug(c, "authenticated request", "user_id", claims.UserID, "roles", claims.Roles)

		c.Next()
	}
}

// readOnlyMethods are what an impersonation token may send. Every GET in the API
// only reads.
var readOnlyMethods = map[string]bool{
	http.MethodGet:     true,
	http.MethodHead:    true,
	http.MethodOptions: true,
}

// AllowWhileImpersonating lets an impersonation token make this write, such as
// stopping the impersonation. Put it before RequireAuth.
func AllowWhileImpersonating() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Set(constants.AllowWhileImpersonatingKey, true)
		c.Next()
	}
}

// tokenRevoked checks for a revocation such as a logout or a password reset. If
// Redis fails it logs the error and allows the request: an outage shouldn't log out
// every user, and tokens still expire on their own within minutes.
//
// The markers checked are those of userID and sessionID: the token's own, or
// for an impersonation, also the impersonator's.
func tokenRevoked(c *gin.Context, revoker session.TokenRevoker, userID, sessionID string, claims *session.AccessClaims) bool {
	ctx, cancel := context.WithTimeout(c.Request.Context(), revocationCheckTimeout)
	defer cancel()

	revocations, err := revoker.Revocations(ctx, userID, sessionID)
	if err != nil {
		rlog.Error(c, "token revocation check failed, allowing request", err, "user_id", userID)
		return false
	}
	return revocations.Rejects(claims)
}
