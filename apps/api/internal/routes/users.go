package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/users"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
)

func setupUserRoutes(router *gin.RouterGroup, h *users.Handler, requireAuth gin.HandlerFunc) {
	r := router.Group("/admin/users",
		requireAuth,
		middleware.RequireRole(constants.AdminRoles...),
	)
	r.GET("", h.List)
	r.GET("/:id", h.Get)
	r.PUT("/:id/roles", h.SetRoles)
	r.PUT("/:id/permissions", h.SetPermissions)
}
