// Package academics serves the institution's academic structure: settings,
// academic years and terms, programs and their levels, subjects, sections,
// courses and enrollments. Admins manage it under /admin; teachers and
// students read their own part of it under /teacher and /student.
//
// Handlers call the Store directly. Their tests run against Postgres (see
// testServer), since most of the rules live in the schema's constraints.
package academics

import (
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

type Handler struct {
	Store *Store
}

func NewHandler(store *Store) *Handler {
	return &Handler{Store: store}
}

// pathID reads the :id path parameter, answering 400 if it isn't a UUID.
func pathID(c *gin.Context) (pgtype.UUID, bool) {
	return validator.ParamUUID(c, "id")
}
