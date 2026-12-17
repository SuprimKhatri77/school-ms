package academics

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
// methods return them for rules checked in Go (a class teacher must hold the
// teacher role); constraintErrors maps the rules the schema enforces.
type ruleError struct {
	status  int
	code    string
	message string
}

func (e *ruleError) Error() string { return e.message }

func newRuleError(status int, code, message string) *ruleError {
	return &ruleError{status: status, code: code, message: message}
}

// constraintErrors maps each named constraint, unique index and trigger rule in
// migrations 000007–000010 to its response. Foreign keys aren't listed: their
// meaning depends on the operation (see writeError and writeDeleteError).
var constraintErrors = map[string]*ruleError{
	// academic years and terms
	"idx_academic_years_name":        newRuleError(http.StatusConflict, constants.AlreadyExists, "An academic year with this name already exists"),
	"academic_years_dates":           newRuleError(http.StatusBadRequest, constants.InvalidDates, "The end date must be after the start date"),
	"academic_years_no_overlap":      newRuleError(http.StatusConflict, constants.DatesOverlap, "These dates overlap another academic year"),
	"idx_academic_years_one_current": newRuleError(http.StatusConflict, constants.AlreadyExists, "Another academic year was made current at the same time; try again"),
	"idx_academic_terms_name":        newRuleError(http.StatusConflict, constants.AlreadyExists, "This academic year already has a term with this name"),
	"academic_terms_dates":           newRuleError(http.StatusBadRequest, constants.InvalidDates, "The end date must be after the start date"),
	"academic_terms_no_overlap":      newRuleError(http.StatusConflict, constants.DatesOverlap, "These dates overlap another term of the year"),
	"academic_terms_within_year":     newRuleError(http.StatusBadRequest, constants.DatesOutsideYear, "Terms must lie within their academic year"),

	// programs, levels and subjects
	"idx_programs_code":          newRuleError(http.StatusConflict, constants.AlreadyExists, "A program with this code already exists"),
	"programs_advances_by_fixed": newRuleError(http.StatusConflict, constants.AdvancesByLocked, "This program has sections or admission rounds, so it can't switch between yearly and term-based"),
	"program_levels_position":    newRuleError(http.StatusConflict, constants.AlreadyExists, "The levels were changed at the same time by someone else; reload and try again"),
	"idx_program_levels_name":    newRuleError(http.StatusConflict, constants.AlreadyExists, "Two levels of a program can't share a name"),
	"idx_subjects_code":          newRuleError(http.StatusConflict, constants.AlreadyExists, "A subject with this code already exists"),
	"curriculum_subjects_pkey":   newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A subject is listed twice"),

	// sections, courses and enrollments
	"idx_sections_name":               newRuleError(http.StatusConflict, constants.AlreadyExists, "This level already has a section with this name for the period"),
	"sections_term_matches_program":   newRuleError(http.StatusBadRequest, constants.TermMismatch, "Sections of a term-based program need a term; sections of a yearly program have none"),
	"sections_term_in_year":           newRuleError(http.StatusBadRequest, constants.TermMismatch, "The term doesn't exist or belongs to a different academic year"),
	"sections_period_fixed":           newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A section's level, year and term can't change"),
	"courses_subject_once":            newRuleError(http.StatusConflict, constants.AlreadyExists, "The section already has a course for this subject"),
	"course_teachers_pkey":            newRuleError(http.StatusBadRequest, constants.ValidationFailed, "A teacher is listed twice"),
	"enrollments_student_section":     newRuleError(http.StatusConflict, constants.AlreadyEnrolled, "The student is already enrolled in this section"),
	"idx_enrollments_one_active":      newRuleError(http.StatusConflict, constants.AlreadyEnrolled, "The student is already in another section of this program for the same period"),
	"idx_enrollments_roll_number":     newRuleError(http.StatusConflict, constants.AlreadyExists, "Another student in the section has this roll number"),
	"enrollments_dates":               newRuleError(http.StatusBadRequest, constants.InvalidDates, "The end date can't be before the enrollment date"),
	"enrollments_ended_when_inactive": newRuleError(http.StatusBadRequest, constants.InvalidDates, "Only an enrollment that has ended has an end date"),
}

// writeError answers a failed create, read or update: 404 when the record
// doesn't exist, the mapped response for a broken rule, 400 for a reference to
// a record that doesn't exist, and 500 for anything else.
func writeError(c *gin.Context, err error, notFound string) {
	if errors.Is(err, pgx.ErrNoRows) {
		writeNotFound(c, notFound)
		return
	}
	// A mapped foreign key (sections_term_in_year) says more than the generic
	// answer below.
	if _, mapped := constraintErrors[database.ViolatedConstraint(err)]; !mapped && database.IsForeignKeyViolation(err) {
		rlog.Warn(c, "reference to a missing record", "constraint", database.ViolatedConstraint(err))
		response.Error(c, http.StatusBadRequest, constants.InvalidReference, "A record this refers to doesn't exist")
		return
	}
	writeRuleOrInternal(c, err)
}

func writeNotFound(c *gin.Context, message string) {
	response.Error(c, http.StatusNotFound, constants.NotFound, message)
}

// writeDeleteError is writeError for deletes, where a foreign key violation
// means other records still use the one being deleted.
func writeDeleteError(c *gin.Context, err error, inUse string) {
	if database.IsForeignKeyViolation(err) {
		response.Error(c, http.StatusConflict, constants.InUse, inUse)
		return
	}
	writeRuleOrInternal(c, err)
}

func writeRuleOrInternal(c *gin.Context, err error) {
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
	rlog.Error(c, "academics request failed", err)
	response.Internal(c)
}
