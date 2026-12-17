package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/impersonation"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
)

// setupImpersonationRoutes mounts starting and listing impersonations for
// admins (the handlers check the permission), and stopping one for whoever is
// being viewed as, which is the only write an impersonation token may make.
func setupImpersonationRoutes(router *gin.RouterGroup, h *impersonation.Handler, requireAuth gin.HandlerFunc) {
	admin := router.Group("/admin/impersonations", requireAuth, middleware.RequireRole(constants.AdminRoles...))
	admin.POST("", h.Start)
	admin.GET("", h.List)

	router.POST("/impersonation/stop", middleware.AllowWhileImpersonating(), requireAuth, h.Stop)
}
