package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/academics"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
)

// setupAcademicRoutes mounts the academic structure: public, admin, teacher and
// student routes. requireAuth is middleware.RequireAuth; tests pass one with a
// fake token revoker.
func setupAcademicRoutes(router *gin.RouterGroup, h *academics.Handler, requireAuth gin.HandlerFunc) {
	h.PublicRoutes(router)
	h.AdminRoutes(router.Group("/admin", requireAuth, middleware.RequireRole(constants.AdminRoles...)))
	h.TeacherRoutes(router.Group("/teacher", requireAuth, middleware.RequireRole(constants.RoleTeacher)))
	h.StudentRoutes(router.Group("/student", requireAuth, middleware.RequireRole(constants.RoleStudent)))
}
