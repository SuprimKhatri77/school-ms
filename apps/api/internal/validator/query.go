package validator

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

// BindQuery decodes the query string into T using `form` tags, trims its
// strings and validates it, like BindJSON does for bodies. On failure it writes
// a 400 and returns (nil, false).
func BindQuery[T any](c *gin.Context) (*T, bool) {
	var query T
	err := binding.Query.Bind(c.Request, &query)
	if err == nil {
		err = trimStrings(&query)
	}
	if err == nil {
		err = binding.Validator.ValidateStruct(&query)
	}
	if err != nil {
		rlog.Warn(c, "invalid query parameters", "error", err)

		c.JSON(http.StatusBadRequest, response.Body{
			Success: false,
			Message: "Invalid query parameters",
			Code:    constants.InvalidQueryParam,
			Errors:  Parse(err, query),
		})
		return nil, false
	}
	return &query, true
}

// ParamUUID reads a UUID path parameter, such as :id. A malformed one gets a 400
// rather than reaching the database.
func ParamUUID(c *gin.Context, name string) (pgtype.UUID, bool) {
	id, err := utils.ConvertToUUID(c.Param(name))
	if err != nil {
		rlog.Warn(c, "invalid id in path", "param", name, "value", c.Param(name))
		response.Error(c, http.StatusBadRequest, constants.InvalidIDFormat, "Invalid ID")
		return pgtype.UUID{}, false
	}
	return id, true
}

// PageQuery is the page and page size of a list endpoint. Embed it in a query
// struct; the defaults apply when the client leaves them out or sends 0. Pages
// stop at 1000 (100,000 rows at the largest size): OFFSET reads and drops every
// row before the page, so deeper pages cost more and help nobody. Narrow the
// search instead.
type PageQuery struct {
	Page  int `form:"page" binding:"omitempty,gte=1,lte=1000"`
	Limit int `form:"limit" binding:"omitempty,gte=1,lte=100"`
}

const defaultPageSize = 20

// Normalized returns the page and limit with defaults filled in, and the offset.
func (p PageQuery) Normalized() (page, limit, offset int) {
	page, limit = p.Page, p.Limit
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = defaultPageSize
	}
	return page, limit, (page - 1) * limit
}
