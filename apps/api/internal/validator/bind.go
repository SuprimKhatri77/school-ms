package validator

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
)

// BindJSON decodes the request body into T, trims its string fields (see
// trimStrings) and validates it. Trimming comes first so " ada@example.com "
// passes the email rule instead of being rejected for its spaces.
// On failure it writes a 400 response and returns (nil, false). A body that
// isn't declared as JSON is a 415: a cross-site form can only send text/plain,
// form or multipart bodies, so this keeps such posts away from every handler
// whatever the CORS and cookie settings.
func BindJSON[T any](c *gin.Context) (*T, bool) {
	if c.ContentType() != binding.MIMEJSON {
		rlog.Warn(c, "request body is not JSON", "content_type", c.ContentType())
		response.Error(c, http.StatusUnsupportedMediaType, constants.UnsupportedMediaType, "Send the request body as application/json")
		return nil, false
	}

	var body T
	err := json.NewDecoder(c.Request.Body).Decode(&body)
	if err == nil {
		err = trimStrings(&body)
	}
	if err == nil {
		err = binding.Validator.ValidateStruct(&body)
	}
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			rlog.Warn(c, "request body too large", "limit", tooLarge.Limit)
			response.Error(c, http.StatusRequestEntityTooLarge, constants.PayloadTooLarge, "Request body is too large")
			return nil, false
		}

		rlog.Warn(c, "invalid request payload", "error", err)

		c.JSON(http.StatusBadRequest, response.Body{
			Success: false,
			Message: "Invalid request body",
			Code:    constants.ValidationFailed,
			Errors:  Parse(err, body),
		})
		return nil, false
	}

	return &body, true
}
