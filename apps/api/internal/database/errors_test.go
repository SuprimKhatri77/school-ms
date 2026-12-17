package database

import (
	"errors"
	"fmt"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/stretchr/testify/assert"
)

func TestIsUniqueViolation(t *testing.T) {
	assert.True(t, IsUniqueViolation(&pgconn.PgError{Code: "23505"}))
	assert.True(t, IsUniqueViolation(fmt.Errorf("create user: %w", &pgconn.PgError{Code: "23505"})), "wrapped")
	assert.False(t, IsUniqueViolation(&pgconn.PgError{Code: "23503"}), "foreign key violation")
	assert.False(t, IsUniqueViolation(errors.New("connection refused")))
	assert.False(t, IsUniqueViolation(nil))
}

func TestIsForeignKeyViolation(t *testing.T) {
	assert.True(t, IsForeignKeyViolation(fmt.Errorf("delete: %w", &pgconn.PgError{Code: "23503"})))
	assert.False(t, IsForeignKeyViolation(&pgconn.PgError{Code: "23505"}))
	assert.False(t, IsForeignKeyViolation(nil))
}

func TestViolatedConstraint(t *testing.T) {
	for _, code := range []string{"23505", "23503", "23514", "23P01"} {
		err := fmt.Errorf("write: %w", &pgconn.PgError{Code: code, ConstraintName: "some_rule"})
		assert.Equal(t, "some_rule", ViolatedConstraint(err), code)
	}
	assert.Empty(t, ViolatedConstraint(&pgconn.PgError{Code: "40001", ConstraintName: "ignored"}), "serialization failure")
	assert.Empty(t, ViolatedConstraint(errors.New("connection refused")))
	assert.Empty(t, ViolatedConstraint(nil))
}
