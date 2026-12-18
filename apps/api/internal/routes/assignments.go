package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/assignments"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
)

// setupAssignmentRoutes mounts the assignment endpoints under /teacher and
// /student. requireAuth is middleware.RequireAuth; tests pass one with a fake
// token revoker.
func setupAssignmentRoutes(router *gin.RouterGroup, h *assignments.Handler, requireAuth gin.HandlerFunc) {
	h.TeacherRoutes(router.Group("/teacher", requireAuth, middleware.RequireRole(constants.RoleTeacher)))
	h.StudentRoutes(router.Group("/student", requireAuth, middleware.RequireRole(constants.RoleStudent)))
}
