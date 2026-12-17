package database

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

// Postgres SQLSTATEs for writes the schema refuses.
const (
	uniqueViolation     = "23505"
	foreignKeyViolation = "23503"
	checkViolation      = "23514"
	exclusionViolation  = "23P01"
)

// IsUniqueViolation reports whether err is Postgres refusing a duplicate value,
// such as registering an email that's already taken.
func IsUniqueViolation(err error) bool {
	return hasCode(err, uniqueViolation)
}

// IsForeignKeyViolation reports whether err is Postgres refusing a reference to
// a missing row, or a delete of a row others still reference.
func IsForeignKeyViolation(err error) bool {
	return hasCode(err, foreignKeyViolation)
}

// ViolatedConstraint returns the name of the constraint or unique index a write
// broke (unique, foreign key, check or exclusion), or "" for any other error.
// Triggers in the migrations raise check violations with a constraint name too,
// so handlers can map every rule to a response the same way.
func ViolatedConstraint(err error) string {
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) {
		return ""
	}
	switch pgErr.Code {
	case uniqueViolation, foreignKeyViolation, checkViolation, exclusionViolation:
		return pgErr.ConstraintName
	}
	return ""
}

func hasCode(err error, code string) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == code
}
