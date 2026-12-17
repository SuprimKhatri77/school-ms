// Package authz answers "who is calling and what may they do". RequireAuth and
// RequireRole gate whole routes by role; handlers use this package to check
// access to specific records, such as a course the caller teaches.
package authz

import (
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

// Actor is the signed-in user making the request, as RequireAuth verified them.
// Roles come from the access token, so they can be up to one token lifetime old;
// a role change revokes the user's tokens, so in practice they are current.
type Actor struct {
	ID    pgtype.UUID
	IDStr string
	Roles []string
	// SessionID is the login session the token belongs to, or the
	// impersonation session for an impersonation token.
	SessionID string
	// ImpersonatorID is set when someone else is viewing the app as this user
	// (read-only; RequireAuth refuses writes).
	ImpersonatorID string
}

// Impersonated reports whether the request comes from someone viewing the app
// as this user.
func (a Actor) Impersonated() bool {
	return a.ImpersonatorID != ""
}

// Has reports whether the actor holds at least one of roles.
func (a Actor) Has(roles ...string) bool {
	return constants.HasAnyRole(a.Roles, roles...)
}

// IsAdmin reports whether the actor may use the admin area.
func (a Actor) IsAdmin() bool {
	return a.Has(constants.AdminRoles...)
}

// IsSuperAdmin reports whether the actor may manage admins.
func (a Actor) IsSuperAdmin() bool {
	return a.Has(constants.RoleSuperAdmin)
}

// FromContext returns the actor RequireAuth stored for this request. A missing
// or malformed ID means the route isn't behind RequireAuth, which is a server
// bug, so it writes a 500 and returns false.
func FromContext(c *gin.Context) (Actor, bool) {
	text := c.GetString(constants.UserIDKey)
	id, err := utils.ConvertToUUID(text)
	if err != nil {
		rlog.Error(c, "invalid user_id in context", err, "user_id", text)
		response.Internal(c)
		return Actor{}, false
	}
	return Actor{
		ID:             id,
		IDStr:          text,
		Roles:          c.GetStringSlice(constants.RolesKey),
		SessionID:      c.GetString(constants.SessionIDKey),
		ImpersonatorID: c.GetString(constants.ImpersonatorIDKey),
	}, true
}
