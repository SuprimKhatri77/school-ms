package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/admissions"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
)

// setupAdmissionRoutes mounts admission rounds: the public list and form, and
// the admin endpoints that manage them, and the signed-in user's own
// applications. requireAuth is middleware.RequireAuth;
// tests pass one with a fake token revoker.
func setupAdmissionRoutes(router *gin.RouterGroup, h *admissions.Handler, requireAuth gin.HandlerFunc) {
	h.PublicRoutes(router)
	h.ApplicantRoutes(router.Group("", requireAuth))
	h.AdminRoutes(router.Group("/admin", requireAuth, middleware.RequireRole(constants.AdminRoles...)))
}
