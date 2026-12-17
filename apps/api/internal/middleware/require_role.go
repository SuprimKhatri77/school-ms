package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
)

// RequireRole lets the request through when the user holds at least one of
// roles. It runs after RequireAuth. Checking that the user may touch a specific
// record, such as a course they teach, is the handler's job.
func RequireRole(roles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		held := c.GetStringSlice(constants.RolesKey)

		if constants.HasAnyRole(held, roles...) {
			c.Next()
			return
		}

		rlog.Warn(c, "insufficient permissions", "roles", held, "required", roles)

		response.Abort(c, http.StatusForbidden, constants.Forbidden, "Insufficient permissions")
	}
}
