package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/users"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
)

func setupUserRoutes(router *gin.RouterGroup, deps Deps) {
	h := &users.Handler{
		Store:   users.NewStore(deps.Pool),
		Config:  deps.Config,
		Revoker: deps.Redis,
	}

	r := router.Group("/admin/users",
		middleware.RequireAuth(deps.Config, deps.Redis),
		middleware.RequireRole(constants.AdminRoles...),
	)
	r.GET("", h.List)
	r.GET("/:id", h.Get)
	r.PUT("/:id/roles", h.SetRoles)
	r.PUT("/:id/permissions", h.SetPermissions)
}
