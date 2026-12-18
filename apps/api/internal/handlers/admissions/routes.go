package admissions

import (
	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
)

// AdminRoutes mounts the admin endpoints on r, which the caller has already
// put behind RequireAuth and RequireRole(AdminRoles...).
func (h *Handler) AdminRoutes(r gin.IRoutes) {
	r.GET("/admission-rounds", h.ListRounds)
	r.POST("/admission-rounds", h.CreateRound)
	r.GET("/admission-rounds/:id", h.GetRound)
	r.PUT("/admission-rounds/:id", h.UpdateRound)
	r.DELETE("/admission-rounds/:id", h.DeleteRound)
	r.POST("/admission-rounds/:id/publish", h.PublishRound)
	r.POST("/admission-rounds/:id/unpublish", h.UnpublishRound)
	r.PUT("/admission-rounds/:id/form", h.SetRoundForm)

	// Review: the queue, one application, its files, notes and decisions.
	r.GET("/applications", h.ListStaffApplications)
	r.GET("/applications/:id", h.GetStaffApplication)
	r.GET(DocumentPath+"/link", h.GetStaffDocumentLink)
	r.POST("/applications/:id/notes", h.AddNote)
	r.POST("/applications/:id/decision", h.DecideApplication)
	r.POST("/applications/:id/accept", h.AcceptApplication)
}

// PublicRoutes mounts the endpoints anyone may call: the published rounds that
// haven't closed, and each one's form.
func (h *Handler) PublicRoutes(r gin.IRoutes) {
	r.GET("/admission-rounds", h.ListPublicRounds)
	r.GET("/admission-rounds/:id", h.GetPublicRound)
}

// ApplicantRoutes mounts the endpoints of a signed-in user's own applications.
// The caller has already put them behind RequireAuth; no role is needed, since
// starting an application is what makes someone an applicant.
func (h *Handler) ApplicantRoutes(r gin.IRoutes) {
	r.POST("/admission-rounds/:id/applications", h.StartApplication)
	r.GET("/applications", h.ListApplications)
	r.GET("/applications/:id", h.GetApplication)
	r.PUT("/applications/:id", h.SaveApplication)
	r.DELETE("/applications/:id", h.DeleteApplication)
	r.POST("/applications/:id/submit", h.SubmitApplication)
	r.POST("/applications/:id/withdraw", h.WithdrawApplication)
	// The upload has its own body limit and timeout in place of the global
	// ones (the routes package leaves this path out of those), after
	// authentication, so only signed-in callers get the extra room.
	r.PUT(DocumentPath, middleware.BodyLimit(uploads.MaxBodyBytes), middleware.LongRequest(uploads.Timeout), h.UploadDocument)
	r.DELETE(DocumentPath, h.RemoveDocument)
	r.GET(DocumentPath+"/link", h.GetDocumentLink)
}
