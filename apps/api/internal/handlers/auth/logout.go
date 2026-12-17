package auth

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

// Logout ends this device's session, including its access token, which would
// otherwise keep working until it expires. The user's other sessions stay.
func (h *Handler) Logout(c *gin.Context) {
	h.endImpersonation(c)
	sessionID, userID, found := h.sessionFromCookies(c)
	session.ClearCookies(c, h.Config)

	if !found {
		rlog.Info(c, "logout without a valid session token")
		response.OK(c, http.StatusOK, "Logged out successfully", nil)
		return
	}

	// Best-effort revoke: cookies are already cleared, so the client is logged out.
	// Log and still return 200 — failing logout after clearing cookies would confuse the user.
	if familyID, err := utils.ConvertToUUID(sessionID); err != nil {
		rlog.Warn(c, "invalid session id on logout", "error", err)
	} else if err := h.Store.RevokeSession(c.Request.Context(), familyID); err != nil {
		rlog.Error(c, "failed to revoke session on logout", err)
	}
	h.revokeSessionTokens(c, sessionID)

	rlog.Info(c, "user logged out", "user_id", userID, "session_id", sessionID)
	response.OK(c, http.StatusOK, "Logged out successfully", nil)
}

// endImpersonation ends the impersonation the access cookie carries, if any,
// so the audit shows when it really stopped. Logging out revokes the
// impersonator's session, which already makes the token useless; this is for
// the record. Failures are only logged.
func (h *Handler) endImpersonation(c *gin.Context) {
	token, err := c.Cookie(session.AccessTokenCookie)
	if err != nil || token == "" {
		return
	}
	claims, err := session.ParseAccess(token, h.Config.JWTAccessSecret)
	if err != nil || claims.Act == nil {
		return
	}
	id, err := utils.ConvertToUUID(claims.SessionID)
	if err != nil {
		return
	}
	if _, err := h.Store.EndImpersonation(c.Request.Context(), id); err != nil {
		rlog.Error(c, "failed to end impersonation on logout", err, "impersonation_id", claims.SessionID)
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()
	if err := h.Revoker.RevokeSession(ctx, claims.SessionID, session.ImpersonationTTL); err != nil {
		rlog.Error(c, "failed to revoke impersonation on logout", err, "impersonation_id", claims.SessionID)
	}
	rlog.Info(c, "impersonation ended by logout", "impersonation_id", claims.SessionID, "impersonator_id", claims.Act.UserID)
}
