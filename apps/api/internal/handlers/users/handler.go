// Package users serves the admin area's user management: listing people,
// viewing one, and changing their roles.
package users

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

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

// Handler serves /admin/users. Every route sits behind RequireAuth and
// RequireRole(AdminRoles...).
type Handler struct {
	Store   Store
	Config  *config.Config
	Revoker session.TokenRevoker
}

// revokeTimeout bounds the Redis write after a role change.
const revokeTimeout = 500 * time.Millisecond

type listQuery struct {
	validator.PageQuery
	Q    string `form:"q" binding:"omitempty,max=100"`
	Role string `form:"role" binding:"omitempty,oneof=admin applicant guardian student superadmin teacher"`
}

// List returns a page of users, newest first, optionally searched by name or
// email and filtered by role.
func (h *Handler) List(c *gin.Context) {
	ctx := c.Request.Context()

	query, ok := validator.BindQuery[listQuery](c)
	if !ok {
		return
	}
	page, limit, offset := query.Normalized()
	q := pgtype.Text{String: escapeLike(query.Q), Valid: query.Q != ""}
	role := pgtype.Text{String: query.Role, Valid: query.Role != ""}

	rows, err := h.Store.ListUsers(ctx, db.ListUsersParams{
		Q:      q,
		Role:   role,
		Limit:  pgtype.Int4{Int32: int32(limit), Valid: true},
		Offset: pgtype.Int4{Int32: int32(offset), Valid: true},
	})
	if err != nil {
		rlog.Error(c, "failed to list users", err)
		response.Internal(c)
		return
	}
	total, err := h.Store.CountUsers(ctx, db.CountUsersParams{Q: q, Role: role})
	if err != nil {
		rlog.Error(c, "failed to count users", err)
		response.Internal(c)
		return
	}

	items := make([]userSummary, 0, len(rows))
	for _, row := range rows {
		items = append(items, newUserSummary(row))
	}

	c.JSON(http.StatusOK, response.Body{
		Success: true,
		Message: "Users",
		Data:    items,
		Meta:    response.NewPaginationMeta(int(total), page, limit),
	})
}

// Get returns one user with their recent role history.
func (h *Handler) Get(c *gin.Context) {
	ctx := c.Request.Context()

	id, ok := validator.ParamUUID(c, "id")
	if !ok {
		return
	}

	user, err := h.Store.GetUserByID(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			response.Error(c, http.StatusNotFound, constants.UserNotFound, "User not found")
			return
		}
		rlog.Error(c, "failed to fetch user", err, "user_id", id)
		response.Internal(c)
		return
	}

	events, err := h.Store.ListUserRoleEvents(ctx, id)
	if err != nil {
		rlog.Error(c, "failed to list role events", err, "user_id", id)
		response.Internal(c)
		return
	}

	response.OK(c, http.StatusOK, "User", newUserDetail(user, events))
}

type setRolesRequest struct {
	Roles []string `json:"roles" label:"Role" binding:"required,max=6,dive,oneof=admin applicant guardian student superadmin teacher"`
}

// SetRoles replaces a user's roles. Admins can grant and revoke every role but
// admin and superadmin, which only a superadmin can change. The user's access
// tokens are revoked, so the change applies on their next request.
func (h *Handler) SetRoles(c *gin.Context) {
	ctx := c.Request.Context()

	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := validator.ParamUUID(c, "id")
	if !ok {
		return
	}
	req, ok := validator.BindJSON[setRolesRequest](c)
	if !ok {
		return
	}

	user, changed, err := h.Store.SetRoles(ctx, actor.ID, id, req.Roles)
	if err != nil {
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			response.Error(c, http.StatusNotFound, constants.UserNotFound, "User not found")
		case errors.Is(err, ErrPrivilegedRole):
			rlog.Warn(c, "role change refused: privileged role", "target_id", id, "roles", req.Roles)
			response.Error(c, http.StatusForbidden, constants.RoleChangeForbidden, "Only a superadmin can grant or remove the admin and superadmin roles")
		case errors.Is(err, ErrNotAdmin):
			rlog.Warn(c, "role change refused: actor no longer admin")
			response.Error(c, http.StatusForbidden, constants.Forbidden, "Insufficient permissions")
		case errors.Is(err, ErrLastSuperadmin):
			response.Error(c, http.StatusConflict, constants.LastSuperadmin, "There must always be at least one superadmin")
		default:
			rlog.Error(c, "failed to set roles", err, "target_id", id)
			response.Internal(c)
		}
		return
	}

	if changed {
		rlog.Info(c, "roles changed", "target_id", id, "roles", user.Roles)
		h.revokeTokens(c, user.ID)
	}

	// The change is committed, so a failure here only costs the history.
	events, err := h.Store.ListUserRoleEvents(ctx, id)
	if err != nil {
		rlog.Error(c, "failed to list role events after change", err, "user_id", id)
	}

	response.OK(c, http.StatusOK, "Roles updated", newUserDetail(user, events))
}

// revokeTokens makes the user's existing access tokens invalid, so their next
// request refreshes and picks up the new roles. A failure is only logged: the
// tokens expire within minutes anyway.
func (h *Handler) revokeTokens(c *gin.Context, userID pgtype.UUID) {
	id, err := utils.UUIDString(userID)
	if err != nil {
		rlog.Error(c, "invalid user id after role change", err)
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()
	if err := h.Revoker.RevokeTokensBefore(ctx, id, time.Now(), h.Config.AccessTokenTTL); err != nil {
		rlog.Error(c, "failed to revoke tokens after role change", err, "user_id", id)
	}
}

// likeEscaper makes % and _ in a search match themselves rather than act as
// ILIKE wildcards. Backslash is Postgres's default escape character.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func escapeLike(s string) string {
	return likeEscaper.Replace(s)
}
