package auth

import (
	"context"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

// revokeTimeout bounds the Redis write that revokes access tokens, so a slow
// Redis can't hold up logout or a password reset.
const revokeTimeout = 500 * time.Millisecond

// sessionFromCookies finds the session to end. The refresh token names it, and a
// valid access token is the fallback, so a client that lost its refresh cookie can
// still revoke the access token it holds. An impersonation token stands for the
// impersonator's session, the one it was started from.
func (h *Handler) sessionFromCookies(c *gin.Context) (sessionID, userID string, found bool) {
	if token, err := c.Cookie(session.RefreshTokenCookie); err == nil && token != "" {
		if claims, err := session.ParseRefresh(token, h.Config.JWTRefreshSecret); err == nil {
			return claims.FamilyID, claims.UserID, true
		}
	}
	if token, err := c.Cookie(session.AccessTokenCookie); err == nil && token != "" {
		if claims, err := session.ParseAccess(token, h.Config.JWTAccessSecret); err == nil {
			if claims.Act != nil {
				return claims.Act.SessionID, claims.Act.UserID, true
			}
			return claims.SessionID, claims.UserID, true
		}
	}
	return "", "", false
}

// revokeSessionTokens rejects the session's access tokens until they expire. A
// failure is logged rather than returned: the session is already revoked in the
// database, so its tokens can't be refreshed and expire within minutes.
func (h *Handler) revokeSessionTokens(c *gin.Context, sessionID string) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()

	if err := h.Revoker.RevokeSession(ctx, sessionID, session.RevocationTTL(h.Config.AccessTokenTTL)); err != nil {
		rlog.Error(c, "failed to revoke session access tokens", err, "session_id", sessionID)
	}
}

// revokeUserTokens rejects every access token the user has been issued so far.
// It runs after the sessions are revoked, so a refresh can't issue a token after
// the cutoff. A failure is logged rather than returned: the sessions are already
// revoked, so old access tokens can't be refreshed and expire within minutes.
func (h *Handler) revokeUserTokens(c *gin.Context, userID string) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()

	if err := h.Revoker.RevokeTokensBefore(ctx, userID, time.Now(), session.RevocationTTL(h.Config.AccessTokenTTL)); err != nil {
		rlog.Error(c, "failed to revoke access tokens", err, "user_id", userID)
	}
}

// endImpersonation ends the impersonation the access cookie carries, if any.
// Each caller (logout, login, refresh) is about to replace or clear that
// cookie, so the impersonation is over; ending it records when, and revoking
// it makes a copy of the token useless. Failures are only logged.
func (h *Handler) endImpersonation(c *gin.Context, by string) {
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
		rlog.Error(c, "failed to end impersonation", err, "impersonation_id", claims.SessionID, "by", by)
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()
	if err := h.Revoker.RevokeSession(ctx, claims.SessionID, session.ImpersonationTTL); err != nil {
		rlog.Error(c, "failed to revoke impersonation", err, "impersonation_id", claims.SessionID, "by", by)
	}
	rlog.Info(c, "impersonation ended", "impersonation_id", claims.SessionID, "impersonator_id", claims.Act.UserID, "by", by)
}

// endImpersonationsOfUser records the end of the impersonations the user is
// in, as impersonator or target, once all their tokens have been revoked,
// which already makes those impersonations' tokens useless. Failures are only
// logged: the rows then show as active until they expire.
func (h *Handler) endImpersonationsOfUser(c *gin.Context, userID pgtype.UUID, reason string) {
	ended, err := h.Store.EndImpersonationsOfUser(c.Request.Context(), db.EndImpersonationsOfUserParams{
		UserID: userID, EndReason: pgtype.Text{String: reason, Valid: true},
	})
	if err != nil {
		rlog.Error(c, "failed to end impersonations", err, "user_id", userID, "reason", reason)
		return
	}
	if len(ended) > 0 {
		rlog.Info(c, "impersonations ended", "count", len(ended), "reason", reason)
	}
}
