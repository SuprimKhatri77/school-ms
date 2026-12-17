package utils

import (
	"strconv"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
)

// The helpers below turn request values into pgtype values for sqlc query
// params. Request structs validate first (dates with date_format, ids with
// uuid), so a value that fails to convert here becomes NULL.

func ToNullableUUID(id string) pgtype.UUID {
	if id == "" {
		return pgtype.UUID{Valid: false}
	}
	var uuid pgtype.UUID
	if err := uuid.Scan(id); err != nil {
		return pgtype.UUID{Valid: false}
	}
	return uuid
}

// PtrToNullableUUID is ToNullableUUID for an optional field.
func PtrToNullableUUID(id *string) pgtype.UUID {
	if id == nil {
		return pgtype.UUID{Valid: false}
	}
	return ToNullableUUID(*id)
}

func PtrToNullableText(s *string) pgtype.Text {
	if s == nil {
		return pgtype.Text{Valid: false}
	}
	return pgtype.Text{String: *s, Valid: true}
}

// OptionalText is PtrToNullableText for optional text fields, where an empty
// value means "none" rather than an empty string.
func OptionalText(s *string) pgtype.Text {
	if s == nil || *s == "" {
		return pgtype.Text{Valid: false}
	}
	return pgtype.Text{String: *s, Valid: true}
}

func ToNullableBool(b *bool) pgtype.Bool {
	if b == nil {
		return pgtype.Bool{Valid: false}
	}
	return pgtype.Bool{Bool: *b, Valid: true}
}

// ToNullableDate parses a YYYY-MM-DD date.
func ToNullableDate(date string) pgtype.Date {
	if date == "" {
		return pgtype.Date{Valid: false}
	}
	t, err := time.Parse(time.DateOnly, date)
	if err != nil {
		return pgtype.Date{Valid: false}
	}
	return pgtype.Date{Time: t, Valid: true}
}

// PtrToNullableDate is ToNullableDate for an optional field.
func PtrToNullableDate(date *string) pgtype.Date {
	if date == nil {
		return pgtype.Date{Valid: false}
	}
	return ToNullableDate(*date)
}

func ToNullableText(s string) pgtype.Text {
	if s == "" {
		return pgtype.Text{Valid: false}
	}
	return pgtype.Text{String: s, Valid: true}
}

// PtrToNullableInt4 converts an optional whole number.
func PtrToNullableInt4(n *int32) pgtype.Int4 {
	if n == nil {
		return pgtype.Int4{Valid: false}
	}
	return pgtype.Int4{Int32: *n, Valid: true}
}

// PtrToNullableNumeric converts an optional decimal, such as credit hours. The
// column's scale rounds it.
func PtrToNullableNumeric(f *float64) pgtype.Numeric {
	var n pgtype.Numeric
	if f == nil {
		return n
	}
	if err := n.Scan(strconv.FormatFloat(*f, 'f', -1, 64)); err != nil {
		return pgtype.Numeric{Valid: false}
	}
	return n
}

func NullData[T any]() any {
	var v *T
	return v
}
