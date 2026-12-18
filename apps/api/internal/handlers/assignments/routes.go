package assignments

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
)

// FilesPath is the route a file is uploaded to, relative to /teacher. Its
// upload (POST) sets its own body limit and timeout.
const FilesPath = "/assignments/:id/files"

// TeacherRoutes mounts the endpoints on r, which the caller has already put
// behind RequireAuth and RequireRole(RoleTeacher).
func (h *Handler) TeacherRoutes(r gin.IRoutes) {
	r.GET("/courses/:id", h.GetCourse)
	r.GET("/courses/:id/assignments", h.ListCourseAssignments)
	r.POST("/courses/:id/assignments", h.CreateAssignment)

	r.GET("/assignments/:id", h.GetAssignment)
	r.PUT("/assignments/:id", h.UpdateAssignment)
	r.DELETE("/assignments/:id", h.DeleteAssignment)
	r.POST("/assignments/:id/publish", h.PublishAssignment)
	r.POST("/assignments/:id/unpublish", h.UnpublishAssignment)

	// The upload has its own body limit and timeout in place of the global
	// ones (the routes package leaves this path out of those), after
	// authentication, so only signed-in teachers get the extra room.
	r.POST(FilesPath, middleware.BodyLimit(uploads.MaxBodyBytes), middleware.LongRequest(uploads.Timeout), h.UploadFile)
	r.DELETE(FilesPath+"/:fileId", h.RemoveFile)
	r.GET(FilesPath+"/:fileId/link", h.GetFileLink)
}
