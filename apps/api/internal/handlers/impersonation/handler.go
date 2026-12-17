// Package impersonation lets support staff view the app as another user,
// read-only, to reproduce a problem the user reports. A superadmin can always
// impersonate; an admin needs the impersonate permission. Every impersonation
// is recorded with its reason.
//
// Starting one swaps the browser's access token for a short impersonation
// token (see session.SignImpersonation) and leaves the impersonator's refresh
// token alone, so when it ends or expires the next refresh brings their own
// access back. RequireAuth refuses every write made with that token.
package impersonation

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/authz"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// Handler serves the impersonation endpoints.
type Handler struct {
	Store   *Store
	Config  *config.Config
	Revoker session.TokenRevoker
}

// revokeTimeout bounds the Redis writes that end impersonations.
const revokeTimeout = 500 * time.Millisecond

// maxUserAgent is how much of the User-Agent header the audit keeps.
const maxUserAgent = 500

type person struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

// sessionResponse matches ImpersonationSessionSchema in @repo/types.
type sessionResponse struct {
	ID        string     `json:"id"`
	Actor     person     `json:"actor"`
	Target    person     `json:"target"`
	Reason    string     `json:"reason"`
	Status    string     `json:"status"`
	StartedAt time.Time  `json:"started_at"`
	ExpiresAt time.Time  `json:"expires_at"`
	EndedAt   *time.Time `json:"ended_at,omitempty"`
	EndReason *string    `json:"end_reason,omitempty"`
	IP        *string    `json:"ip,omitempty"`
	UserAgent *string    `json:"user_agent,omitempty"`
}

func newSessionResponse(r db.ListImpersonationSessionsRow, now time.Time) sessionResponse {
	out := sessionResponse{
		ID:        utils.UUIDText(r.ID),
		Actor:     person{ID: utils.UUIDText(r.ActorID), Name: r.ActorName, Email: r.ActorEmail},
		Target:    person{ID: utils.UUIDText(r.TargetID), Name: r.TargetName, Email: r.TargetEmail},
		Reason:    r.Reason,
		StartedAt: r.StartedAt.Time,
		ExpiresAt: r.ExpiresAt.Time,
		EndReason: utils.TextPtr(r.EndReason),
		IP:        utils.TextPtr(r.Ip),
		UserAgent: utils.TextPtr(r.UserAgent),
	}
	switch {
	case r.EndedAt.Valid:
		out.Status = "ended"
		out.EndedAt = &r.EndedAt.Time
	case !r.ExpiresAt.Time.After(now):
		out.Status = "expired"
	default:
		out.Status = "active"
	}
	return out
}

type startRequest struct {
	UserID string `json:"user_id" label:"User" binding:"required,uuid"`
	Reason string `json:"reason" label:"Reason" binding:"required,min=3,max=500"`
}

// Start begins viewing the app as another user. It answers with the session
// and sets the impersonation token as the access cookie.
func (h *Handler) Start(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	req, ok := validator.BindJSON[startRequest](c)
	if !ok {
		return
	}

	started, err := h.Store.start(c.Request.Context(), StartParams{
		ActorID:   actor.ID,
		TargetID:  utils.ToNullableUUID(req.UserID),
		Reason:    req.Reason,
		IP:        utils.ToNullableText(c.ClientIP()),
		UserAgent: utils.ToNullableText(cleanHeader(c.Request.UserAgent(), maxUserAgent)),
	})
	if err != nil {
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			response.Error(c, http.StatusNotFound, constants.UserNotFound, "User not found")
		case errors.Is(err, ErrNoPermission):
			rlog.Warn(c, "impersonation refused: no permission", "target_id", req.UserID)
			response.Error(c, http.StatusForbidden, constants.Forbidden, "You aren't allowed to impersonate users")
		case errors.Is(err, ErrSelf):
			response.Error(c, http.StatusBadRequest, constants.ImpersonationNotAllowed, "You can't impersonate yourself")
		case errors.Is(err, ErrTargetNotAllowed):
			rlog.Warn(c, "impersonation refused: target ranks too high", "target_id", req.UserID)
			response.Error(c, http.StatusForbidden, constants.ImpersonationNotAllowed, "This user can't be impersonated")
		default:
			rlog.Error(c, "failed to start impersonation", err, "target_id", req.UserID)
			response.Internal(c)
		}
		return
	}
	h.revoke(c, started.Replaced)

	token, err := session.SignImpersonation(h.Config, started.Target, started.Session.ID, session.Impersonator{
		UserID:    actor.IDStr,
		SessionID: actor.SessionID,
		Name:      started.Actor.Name,
	}, started.LoadedAt, started.Session.ExpiresAt.Time)
	if err != nil {
		// The session is recorded but unusable; end it so the audit is honest.
		rlog.Error(c, "failed to sign impersonation token", err)
		if _, endErr := h.Store.EndImpersonation(c.Request.Context(), started.Session.ID); endErr != nil {
			rlog.Error(c, "failed to end unusable impersonation", endErr)
		}
		response.Internal(c)
		return
	}
	session.SetImpersonationCookie(c, h.Config, token, time.Until(started.Session.ExpiresAt.Time))

	rlog.Info(c, "impersonation started",
		"impersonation_id", utils.UUIDText(started.Session.ID),
		"target_id", req.UserID,
	)
	s := started.Session
	response.OK(c, http.StatusCreated, "Impersonation started", newSessionResponse(db.ListImpersonationSessionsRow{
		ID: s.ID, Reason: s.Reason, StartedAt: s.StartedAt, ExpiresAt: s.ExpiresAt,
		EndedAt: s.EndedAt, EndReason: s.EndReason, Ip: s.Ip, UserAgent: s.UserAgent,
		ActorID: started.Actor.ID, ActorName: started.Actor.Name, ActorEmail: started.Actor.Email,
		TargetID: started.Target.ID, TargetName: started.Target.Name, TargetEmail: started.Target.Email,
	}, time.Now()))
}

// Stop ends the caller's impersonation and removes its token, so the next
// request refreshes into the impersonator's own access. It is the one write an
// impersonation token may make.
func (h *Handler) Stop(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	if !actor.Impersonated() {
		response.Error(c, http.StatusBadRequest, constants.NotImpersonating, "You aren't impersonating anyone")
		return
	}
	id, err := utils.ConvertToUUID(actor.SessionID)
	if err != nil {
		rlog.Error(c, "invalid impersonation id in token", err)
		response.Internal(c)
		return
	}

	// Already ended (replaced or revoked) is fine: the cookie still goes.
	if _, err := h.Store.EndImpersonation(c.Request.Context(), id); err != nil {
		rlog.Error(c, "failed to end impersonation", err, "impersonation_id", actor.SessionID)
		response.Internal(c)
		return
	}
	h.revoke(c, []pgtype.UUID{id})
	session.ClearAccessCookie(c, h.Config)

	rlog.Info(c, "impersonation stopped", "impersonation_id", actor.SessionID)
	response.OK(c, http.StatusOK, "Impersonation ended", nil)
}

type listQuery struct {
	validator.PageQuery
	ActorID  string `form:"actor_id" binding:"omitempty,uuid"`
	TargetID string `form:"target_id" binding:"omitempty,uuid"`
}

// List returns impersonations, newest first. A superadmin sees everyone's; an
// admin with the permission sees only their own.
func (h *Handler) List(c *gin.Context) {
	ctx := c.Request.Context()

	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	query, ok := validator.BindQuery[listQuery](c)
	if !ok {
		return
	}

	// From the database, like Start, so a revoked permission applies at once.
	user, err := h.Store.GetUserByID(ctx, actor.ID)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		rlog.Error(c, "failed to load actor", err)
		response.Internal(c)
		return
	}
	actorFilter := utils.ToNullableUUID(query.ActorID)
	switch {
	case err == nil && constants.HasAnyRole(user.Roles, constants.RoleSuperAdmin):
	case err == nil && constants.CanImpersonate(user.Roles, user.Permissions):
		actorFilter = actor.ID
	default:
		response.Error(c, http.StatusForbidden, constants.Forbidden, "You aren't allowed to see impersonations")
		return
	}

	page, limit, offset := query.Normalized()
	filter := db.CountImpersonationSessionsParams{ActorID: actorFilter, TargetID: utils.ToNullableUUID(query.TargetID)}
	rows, err := h.Store.ListImpersonationSessions(ctx, db.ListImpersonationSessionsParams{
		ActorID: filter.ActorID, TargetID: filter.TargetID, Lim: int32(limit), Off: int32(offset),
	})
	if err != nil {
		rlog.Error(c, "failed to list impersonations", err)
		response.Internal(c)
		return
	}
	total, err := h.Store.CountImpersonationSessions(ctx, filter)
	if err != nil {
		rlog.Error(c, "failed to count impersonations", err)
		response.Internal(c)
		return
	}

	now := time.Now()
	items := make([]sessionResponse, 0, len(rows))
	for _, row := range rows {
		items = append(items, newSessionResponse(row, now))
	}
	c.JSON(http.StatusOK, response.Body{
		Success: true,
		Message: "Impersonations",
		Data:    items,
		Meta:    response.NewPaginationMeta(int(total), page, limit),
	})
}

// revoke makes ended impersonations' tokens invalid. A failure is only logged:
// they expire within ImpersonationTTL anyway.
func (h *Handler) revoke(c *gin.Context, ids []pgtype.UUID) {
	if len(ids) == 0 {
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()
	for _, id := range ids {
		if err := h.Revoker.RevokeSession(ctx, utils.UUIDText(id), session.ImpersonationTTL); err != nil {
			rlog.Error(c, "failed to revoke impersonation token", err, "impersonation_id", utils.UUIDText(id))
		}
	}
}

// cleanHeader makes a header value storable as text: valid UTF-8, no NUL (which
// Postgres refuses), and at most n bytes without splitting a character.
func cleanHeader(s string, n int) string {
	s = strings.ReplaceAll(strings.ToValidUTF8(s, ""), "\x00", "")
	if len(s) <= n {
		return s
	}
	cut := n
	for cut > 0 && !utf8.RuneStart(s[cut]) {
		cut--
	}
	return s[:cut]
}
