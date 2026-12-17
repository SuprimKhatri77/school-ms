package academics

import "github.com/gin-gonic/gin"

// AdminRoutes mounts the admin endpoints on r, which the caller has already
// put behind RequireAuth and RequireRole(AdminRoles...).
func (h *Handler) AdminRoutes(r gin.IRoutes) {
	// Institution settings
	r.GET("/institution", h.GetInstitution)
	r.PUT("/institution", h.UpdateInstitution)

	// Academic years and terms
	r.GET("/academic-years", h.ListAcademicYears)
	r.POST("/academic-years", h.CreateAcademicYear)
	r.GET("/academic-years/:id", h.GetAcademicYear)
	r.PUT("/academic-years/:id", h.UpdateAcademicYear)
	r.DELETE("/academic-years/:id", h.DeleteAcademicYear)
	r.POST("/academic-years/:id/make-current", h.MakeAcademicYearCurrent)
	r.POST("/academic-years/:id/terms", h.CreateAcademicTerm)
	r.PUT("/academic-terms/:id", h.UpdateAcademicTerm)
	r.DELETE("/academic-terms/:id", h.DeleteAcademicTerm)

	// Programs, levels and curriculum
	r.GET("/programs", h.ListPrograms)
	r.POST("/programs", h.CreateProgram)
	r.GET("/programs/:id", h.GetProgram)
	r.PUT("/programs/:id", h.UpdateProgram)
	r.DELETE("/programs/:id", h.DeleteProgram)
	r.PUT("/programs/:id/levels", h.SetProgramLevels)
	r.PUT("/program-levels/:id/subjects", h.SetCurriculum)

	// Subjects
	r.GET("/subjects", h.ListSubjects)
	r.POST("/subjects", h.CreateSubject)
	r.GET("/subjects/:id", h.GetSubject)
	r.PUT("/subjects/:id", h.UpdateSubject)
	r.DELETE("/subjects/:id", h.DeleteSubject)

	// Sections, courses and enrollments
	r.GET("/sections", h.ListSections)
	r.POST("/sections", h.CreateSection)
	r.GET("/sections/:id", h.GetSection)
	r.PUT("/sections/:id", h.UpdateSection)
	r.DELETE("/sections/:id", h.DeleteSection)
	r.POST("/sections/:id/courses", h.AddCourse)
	r.DELETE("/courses/:id", h.DeleteCourse)
	r.PUT("/courses/:id/teachers", h.SetCourseTeachers)
	r.GET("/sections/:id/enrollments", h.ListSectionEnrollments)
	r.POST("/sections/:id/enrollments", h.Enroll)
	r.PUT("/enrollments/:id", h.UpdateEnrollment)
}

// TeacherRoutes mounts what a teacher reads about their own teaching, behind
// RequireAuth and RequireRole(RoleTeacher).
func (h *Handler) TeacherRoutes(r gin.IRoutes) {
	r.GET("/courses", h.ListMyCourses)
	r.GET("/courses/:id/students", h.ListCourseStudents)
}

// StudentRoutes mounts what a student reads about their own studies, behind
// RequireAuth and RequireRole(RoleStudent).
func (h *Handler) StudentRoutes(r gin.IRoutes) {
	r.GET("/enrollments", h.ListMyEnrollments)
}

// PublicRoutes mounts endpoints anyone may call, such as the institution's
// name for the public site's header.
func (h *Handler) PublicRoutes(r gin.IRoutes) {
	r.GET("/institution", h.GetInstitution)
}
