package assignments

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
)

// ruleError is a rule the request broke, with the response it gets. Store
// methods and handlers return them for rules checked in Go (a course the
// caller can't teach); constraintErrors maps the rules the schema enforces.
type ruleError struct {
	status  int
	code    string
	message string
}

func (e *ruleError) Error() string { return e.message }

// fieldErrors is a request refused for the fields listed, found while a
// transaction held its locks.
type fieldErrors struct {
	message string
	errs    []response.FieldError
}

func (e *fieldErrors) Error() string { return e.message }

func newRuleError(status int, code, message string) *ruleError {
	return &ruleError{status: status, code: code, message: message}
}

// constraintErrors maps each named constraint in migration 000017 that a
// request can break to its response. The body is checked in Go first, so the
// check constraints only answer for a rule the Go check missed.
var constraintErrors = map[string]*ruleError{
	"assignments_title_check":                newRuleError(http.StatusBadRequest, constants.ValidationFailed, "Enter a title of 1 to 200 characters"),
	"assignments_instructions_check":         newRuleError(http.StatusBadRequest, constants.ValidationFailed, "Instructions can be at most 10000 characters"),
	"assignments_late_penalty":               newRuleError(http.StatusBadRequest, constants.ValidationFailed, "Only the penalty policy takes a late penalty, and it needs one"),
	"assignments_penalty_needs_points":       newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A late penalty needs points to take it from"),
	"assignments_points_check":               newRuleError(http.StatusBadRequest, constants.ValidationFailed, "Points must be between 1 and 1000"),
	"assignments_late_penalty_percent_check": newRuleError(http.StatusBadRequest, constants.ValidationFailed, "The late penalty must be between 1 and 100 percent"),
	// Fallback for a delete that raced a student starting work.
	"assignment_submissions_assignment_id_fkey": newRuleError(http.StatusConflict, constants.InUse, "Students have started work on this assignment; it can't be deleted"),
}

// constraintFields maps the constraints a valid-looking body can still break
// to the field to report them on. assignments_late_until: in a time zone with
// daylight saving, a wall-clock cutoff after the due time can still be the
// same instant or earlier (a due time in the skipped hour moves forward).
var constraintFields = map[string]*fieldErrors{
	"assignments_late_until": fieldError("late_until_on", "Late work must be taken until after the due time"),
}

// writeError answers a failed read or write: 404 when the record doesn't
// exist, the mapped response for a broken rule, 400 for a reference to a record
// that doesn't exist, and 500 for anything else.
func writeError(c *gin.Context, err error, notFound string) {
	if errors.Is(err, pgx.ErrNoRows) {
		writeNotFound(c, notFound)
		return
	}
	if _, mapped := constraintErrors[database.ViolatedConstraint(err)]; !mapped && database.IsForeignKeyViolation(err) {
		rlog.Warn(c, "reference to a missing record", "constraint", database.ViolatedConstraint(err))
		response.Error(c, http.StatusBadRequest, constants.InvalidReference, "A record this refers to doesn't exist")
		return
	}

	invalid, isField := constraintFields[database.ViolatedConstraint(err)]
	if isField || errors.As(err, &invalid) {
		c.JSON(http.StatusBadRequest, response.Body{
			Success: false,
			Message: invalid.message,
			Code:    constants.ValidationFailed,
			Errors:  invalid.errs,
		})
		return
	}
	var rule *ruleError
	if errors.As(err, &rule) {
		response.Error(c, rule.status, rule.code, rule.message)
		return
	}

	name := database.ViolatedConstraint(err)
	if rule, ok := constraintErrors[name]; ok {
		response.Error(c, rule.status, rule.code, rule.message)
		return
	}
	if name != "" {
		// A constraint missing from constraintErrors: still the client's doing,
		// but the message is generic until it's added.
		rlog.Error(c, "unmapped constraint violation", err, "constraint", name)
		response.Error(c, http.StatusConflict, constants.ValidationFailed, "The change conflicts with existing records")
		return
	}
	rlog.Error(c, "assignments request failed", err)
	response.Internal(c)
}

func writeNotFound(c *gin.Context, message string) {
	response.Error(c, http.StatusNotFound, constants.NotFound, message)
}
