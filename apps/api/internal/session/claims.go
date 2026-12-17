package session

import "github.com/golang-jwt/jwt/v5"

type AccessClaims struct {
	UserID    string   `json:"user_id"`
	SessionID string   `json:"sid"`
	Roles     []string `json:"roles"`
	Email     string   `json:"email"`
	Name      string   `json:"name"`
	ImageURL  string   `json:"image_url,omitempty"`
	// Act is set on an impersonation token: the token is for the user above,
	// acting as whom it names. SessionID is then the impersonation session's.
	Act *Impersonator `json:"act,omitempty"`
	jwt.RegisteredClaims
}

// Impersonator is the person behind an impersonation token, after RFC 8693's
// "act" claim.
type Impersonator struct {
	UserID string `json:"sub"`
	// SessionID is the impersonator's own login session, so logging out ends
	// the impersonation too.
	SessionID string `json:"sid"`
	Name      string `json:"name"`
}

type RefreshClaims struct {
	UserID   string `json:"user_id"`
	FamilyID string `json:"family_id"`
	jwt.RegisteredClaims
}
