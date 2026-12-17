package session

import (
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/stretchr/testify/assert"
)

func TestIssuedAtOrBefore(t *testing.T) {
	cutoff := time.Unix(1_000, 500_000_000)

	tests := []struct {
		name     string
		issuedAt *jwt.NumericDate
		want     bool
	}{
		{"earlier", jwt.NewNumericDate(time.Unix(999, 0)), true},
		{"earlier in the same second", jwt.NewNumericDate(time.Unix(1_000, 0)), true},
		{"the same millisecond", jwt.NewNumericDate(time.Unix(1_000, 500_000_000)), true},
		// A refresh right after a role change gets a token that works.
		{"a millisecond later, in the same second", jwt.NewNumericDate(time.Unix(1_000, 501_000_000)), false},
		{"later", jwt.NewNumericDate(time.Unix(1_001, 0)), false},
		{"no issue time", nil, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			claims := AccessClaims{RegisteredClaims: jwt.RegisteredClaims{IssuedAt: tt.issuedAt}}
			assert.Equal(t, tt.want, claims.IssuedAtOrBefore(cutoff))
		})
	}
}

// A cutoff with a sub-millisecond part still revokes a token issued at that
// instant, however the two round.
func TestIssuedAtOrBeforeAtTheCutoffInstant(t *testing.T) {
	for ns := 0; ns < 1_000_000; ns += 50_000 {
		cutoff := time.Unix(1_000, int64(500_000_000+ns))
		claims := AccessClaims{RegisteredClaims: jwt.RegisteredClaims{IssuedAt: jwt.NewNumericDate(cutoff)}}
		assert.True(t, claims.IssuedAtOrBefore(cutoff), "sub-ms part %dns", ns)
	}
}
