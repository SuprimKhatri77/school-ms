package admissions

import "github.com/gin-gonic/gin"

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
}

// PublicRoutes mounts the endpoints anyone may call: the published rounds that
// haven't closed, and each one's form.
func (h *Handler) PublicRoutes(r gin.IRoutes) {
	r.GET("/admission-rounds", h.ListPublicRounds)
	r.GET("/admission-rounds/:id", h.GetPublicRound)
}
