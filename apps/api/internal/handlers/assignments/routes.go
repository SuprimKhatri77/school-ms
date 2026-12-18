package assignments

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
)

// FilesPath is the route a file is uploaded to, relative to /teacher. Its
// upload (POST) sets its own body limit and timeout.
const FilesPath = "/assignments/:id/files"

// SubmissionFilesPath is the route a student's file is uploaded to, relative
// to /student. Its upload (POST) sets its own body limit and timeout.
const SubmissionFilesPath = "/assignments/:id/submission/files"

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

	// Grading. Grades stay private until returned.
	r.GET("/assignments/:id/work", h.ListWork)
	r.GET("/assignments/:id/work/:studentId", h.GetWork)
	r.GET("/assignments/:id/work/:studentId/files/:fileId/link", h.GetWorkFileLink)
	r.PUT("/assignments/:id/work/:studentId/grade", h.GradeWork)
	r.POST("/assignments/:id/work/:studentId/return", h.ReturnOne)
	r.POST("/assignments/:id/return", h.ReturnWork)
}

// StudentRoutes mounts the students' endpoints on r, which the caller has
// already put behind RequireAuth and RequireRole(RoleStudent).
func (h *Handler) StudentRoutes(r gin.IRoutes) {
	r.GET("/assignments", h.ListMyAssignments)
	r.GET("/assignments/:id", h.GetMyAssignment)
	r.GET("/assignments/:id/files/:fileId/link", h.GetMyAssignmentFileLink)

	r.PUT("/assignments/:id/submission", h.SaveSubmission)
	r.POST("/assignments/:id/submission/submit", h.SubmitWork)
	r.POST("/assignments/:id/submission/unsubmit", h.UnsubmitWork)
	// Like the teacher's upload, this one has its own body limit and timeout.
	r.POST(SubmissionFilesPath, middleware.BodyLimit(uploads.MaxBodyBytes), middleware.LongRequest(uploads.Timeout), h.UploadSubmissionFile)
	r.DELETE(SubmissionFilesPath+"/:fileId", h.RemoveSubmissionFile)
	r.GET(SubmissionFilesPath+"/:fileId/link", h.GetMySubmissionFileLink)
}
