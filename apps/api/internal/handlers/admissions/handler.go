// Package admissions serves admission rounds: the school opens a round for one
// level of a program, publishes it with its own application form, and people
// apply through it. Admins manage rounds under /admin; the published ones are
// listed publicly.
//
// Handlers call the Store directly. Their tests run against Postgres (see
// newTestEnv), since most of the rules live in the schema's constraints.
package admissions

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
