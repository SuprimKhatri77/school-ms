package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/academics"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
)

func setupAcademicRoutes(router *gin.RouterGroup, deps Deps) {
	h := academics.NewHandler(academics.NewStore(deps.Pool))

	h.PublicRoutes(router)

	h.AdminRoutes(router.Group("/admin",
		middleware.RequireAuth(deps.Config, deps.Redis),
		middleware.RequireRole(constants.AdminRoles...),
	))
	h.TeacherRoutes(router.Group("/teacher",
		middleware.RequireAuth(deps.Config, deps.Redis),
		middleware.RequireRole(constants.RoleTeacher),
	))
	h.StudentRoutes(router.Group("/student",
		middleware.RequireAuth(deps.Config, deps.Redis),
		middleware.RequireRole(constants.RoleStudent),
	))
}
