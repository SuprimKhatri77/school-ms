// Package users serves the admin area's user management: listing people,
// viewing one, and changing their roles and permissions.
package users

import (
	"context"
	"errors"
	"net/http"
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
	q := pgtype.Text{String: utils.EscapeLike(query.Q), Valid: query.Q != ""}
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

	roleEvents, permissionEvents, err := h.history(ctx, id)
	if err != nil {
		rlog.Error(c, "failed to list user history", err, "user_id", id)
		response.Internal(c)
		return
	}

	response.OK(c, http.StatusOK, "User", newUserDetail(user, roleEvents, permissionEvents))
}

type setRolesRequest struct {
	Roles []string `json:"roles" label:"Role" binding:"required,max=6,dive,oneof=admin applicant guardian student superadmin teacher"`
}

// SetRoles replaces a user's roles. Admins can grant and revoke every role but
// admin and superadmin, which only a superadmin can change. The user's access
// tokens are revoked, so the change applies on their next request, and so are
// those of any impersonation they were in.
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

	result, err := h.Store.SetRoles(ctx, actor.ID, id, req.Roles)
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

	if result.Changed {
		rlog.Info(c, "roles changed", "target_id", id, "roles", result.User.Roles)
		h.revokeTokens(c, result.User.ID)
	}
	h.revokeImpersonations(c, result.EndedImpersonations)

	h.respondChanged(c, result.User, "Roles updated")
}

// history returns the user's recent role and permission changes.
func (h *Handler) history(ctx context.Context, id pgtype.UUID) ([]db.ListUserRoleEventsRow, []db.ListUserPermissionEventsRow, error) {
	roleEvents, err := h.Store.ListUserRoleEvents(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	permissionEvents, err := h.Store.ListUserPermissionEvents(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	return roleEvents, permissionEvents, nil
}

// respondChanged answers a committed change with the user and their history. A
// failure to read the history only costs the history.
func (h *Handler) respondChanged(c *gin.Context, user db.User, message string) {
	roleEvents, permissionEvents, err := h.history(c.Request.Context(), user.ID)
	if err != nil {
		rlog.Error(c, "failed to list user history after change", err, "user_id", user.ID)
	}
	response.OK(c, http.StatusOK, message, newUserDetail(user, roleEvents, permissionEvents))
}

type setPermissionsRequest struct {
	Permissions []string `json:"permissions" label:"Permission" binding:"required,max=1,dive,oneof=impersonate"`
}

// SetPermissions replaces a user's permissions. Only a superadmin can, and
// only admins can be given impersonate. Taking it away ends the impersonations
// the user has running.
func (h *Handler) SetPermissions(c *gin.Context) {
	ctx := c.Request.Context()

	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := validator.ParamUUID(c, "id")
	if !ok {
		return
	}
	req, ok := validator.BindJSON[setPermissionsRequest](c)
	if !ok {
		return
	}

	result, err := h.Store.SetPermissions(ctx, actor.ID, id, req.Permissions)
	if err != nil {
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			response.Error(c, http.StatusNotFound, constants.UserNotFound, "User not found")
		case errors.Is(err, ErrNotSuperadmin):
			rlog.Warn(c, "permission change refused: not a superadmin", "target_id", id)
			response.Error(c, http.StatusForbidden, constants.Forbidden, "Only a superadmin can change permissions")
		case errors.Is(err, ErrPermissionRequiresAdmin):
			response.Error(c, http.StatusBadRequest, constants.PermissionRequiresAdmin, "Only admins can be allowed to impersonate")
		default:
			rlog.Error(c, "failed to set permissions", err, "target_id", id)
			response.Internal(c)
		}
		return
	}

	if result.Changed {
		rlog.Info(c, "permissions changed", "target_id", id, "permissions", result.User.Permissions)
	}
	h.revokeImpersonations(c, result.EndedImpersonations)
	h.respondChanged(c, result.User, "Permissions updated")
}

// revokeImpersonations makes the tokens of ended impersonations invalid. A
// failure is only logged: they expire within ImpersonationTTL anyway.
func (h *Handler) revokeImpersonations(c *gin.Context, ids []pgtype.UUID) {
	if len(ids) == 0 {
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), revokeTimeout)
	defer cancel()
	for _, id := range ids {
		if err := h.Revoker.RevokeSession(ctx, utils.UUIDText(id), session.ImpersonationTTL); err != nil {
			rlog.Error(c, "failed to revoke an ended impersonation", err, "impersonation_id", utils.UUIDText(id))
		}
	}
	rlog.Info(c, "impersonations ended", "count", len(ids))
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
	if err := h.Revoker.RevokeTokensBefore(ctx, id, time.Now(), session.RevocationTTL(h.Config.AccessTokenTTL)); err != nil {
		rlog.Error(c, "failed to revoke tokens after role change", err, "user_id", id)
	}
}
