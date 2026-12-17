package academics

import "github.com/gin-gonic/gin"

// AdminRoutes mounts the admin endpoints on r, which the caller has already
// put behind RequireAuth and RequireRole(AdminRoles...).
func (h *Handler) AdminRoutes(r gin.IRoutes) {
	// Institution settings
	// (added with institution.go)

	// Academic years and terms
	// (added with years.go)

	// Programs, levels and curriculum
	// (added with programs.go)

	// Subjects
	r.GET("/subjects", h.ListSubjects)
	r.POST("/subjects", h.CreateSubject)
	r.GET("/subjects/:id", h.GetSubject)
	r.PUT("/subjects/:id", h.UpdateSubject)
	r.DELETE("/subjects/:id", h.DeleteSubject)

	// Sections, courses and enrollments
	// (added with sections.go)
}

// TeacherRoutes mounts what a teacher reads about their own teaching, behind
// RequireAuth and RequireRole(RoleTeacher).
func (h *Handler) TeacherRoutes(r gin.IRoutes) {
}

// StudentRoutes mounts what a student reads about their own studies, behind
// RequireAuth and RequireRole(RoleStudent).
func (h *Handler) StudentRoutes(r gin.IRoutes) {
}

// PublicRoutes mounts endpoints anyone may call, such as the institution's
// name for the website header.
func (h *Handler) PublicRoutes(r gin.IRoutes) {
}
