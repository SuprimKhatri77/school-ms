package admissions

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
// methods return them for rules checked in Go (a round with applications keeps
// its period); constraintErrors maps the rules the schema enforces.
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

// constraintErrors maps each named constraint and trigger rule in migration
// 000015 to its response. Every foreign key a round write can break is listed
// here, so no write falls through to a generic answer.
var constraintErrors = map[string]*ruleError{
	"admission_rounds_dates":                 newRuleError(http.StatusBadRequest, constants.InvalidDates, "The closing date can't be before the opening date"),
	"admission_rounds_term_matches_program":  newRuleError(http.StatusBadRequest, constants.TermMismatch, "Rounds of a term-based program need a term; rounds of a yearly program have none"),
	"admission_rounds_term_in_year":          newRuleError(http.StatusBadRequest, constants.TermMismatch, "The term doesn't exist or belongs to a different academic year"),
	"admission_rounds_program_level_id_fkey": newRuleError(http.StatusBadRequest, constants.InvalidReference, "The level doesn't exist"),
	"admission_rounds_academic_year_id_fkey": newRuleError(http.StatusBadRequest, constants.InvalidReference, "The academic year doesn't exist"),
	"admission_round_fields_position":        newRuleError(http.StatusConflict, constants.AlreadyExists, "The form was changed at the same time by someone else; reload and try again"),
	"admission_round_documents_position":     newRuleError(http.StatusConflict, constants.AlreadyExists, "The form was changed at the same time by someone else; reload and try again"),
	// Accepting enrolls the student (see Store.accept).
	"enrollments_student_section": newRuleError(http.StatusConflict, constants.AlreadyEnrolled, "The student is already enrolled in this section"),
	"idx_enrollments_one_active":  newRuleError(http.StatusConflict, constants.AlreadyEnrolled, "The student is already in a section of this program for the same period"),
	"idx_enrollments_roll_number": newRuleError(http.StatusConflict, constants.AlreadyExists, "Another student in the section has this roll number"),
	// Fallback for a delete that raced an application being created.
	"applications_round_id_fkey": newRuleError(http.StatusConflict, constants.InUse, "People have applied to this round; it can't be deleted"),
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
	var invalid *fieldErrors
	if errors.As(err, &invalid) {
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
	rlog.Error(c, "admissions request failed", err)
	response.Internal(c)
}

func writeNotFound(c *gin.Context, message string) {
	response.Error(c, http.StatusNotFound, constants.NotFound, message)
}
