// Package assignments serves a course's assignments to its teachers: they
// write an assignment, attach files, set its due time and late policy, and
// publish it for the section's students. Teachers use it under /teacher.
//
// Every route checks the caller teaches the course (see authz.CanTeachCourse);
// a course or assignment the caller may not use answers 404, the same as one
// that doesn't exist, so IDs can't be probed.
//
// Handlers call the Store directly. Their tests run against Postgres (see
// newTestEnv), since most of the rules live in the schema's constraints.
package assignments

import (
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/ratelimit"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// Handler serves the assignment endpoints.
type Handler struct {
	Store *Store
	// Files keeps the assignments' files. It is nil when no storage is
	// configured, and then uploads and links answer 503.
	Files   uploads.FileStore
	Limiter ratelimit.Limiter
}

// NewHandler builds the handler. Pass files as a nil interface, not a nil
// *cloudinary.Client, when there is no storage.
func NewHandler(store *Store, files uploads.FileStore, limiter ratelimit.Limiter) *Handler {
	return &Handler{Store: store, Files: files, Limiter: limiter}
}

// pathID reads the :id path parameter, answering 400 if it isn't a UUID.
func pathID(c *gin.Context) (pgtype.UUID, bool) {
	return validator.ParamUUID(c, "id")
}
