package utils

import "strings"

// NormalizeEmail returns the canonical form stored in users.email, so addresses
// differing only by case resolve to one account.
func NormalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

// likeEscaper makes % and _ in a search match themselves rather than act as
// ILIKE wildcards. Backslash is Postgres's default escape character.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// EscapeLike prepares user input for a LIKE or ILIKE pattern.
func EscapeLike(s string) string {
	return likeEscaper.Replace(s)
}
