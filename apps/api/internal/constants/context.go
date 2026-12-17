package constants

const (
	RequestIDHeader = "X-Request-ID"
	RequestIDKey    = "requestID"
	UserIDKey       = "user_id"
	RolesKey        = "roles"
	SessionIDKey    = "session_id"
	// Set on requests made with an impersonation token.
	ImpersonatorIDKey  = "impersonator_id"
	ImpersonationIDKey = "impersonation_id"
	// Set by AllowWhileImpersonating on the few writes an impersonation may make.
	AllowWhileImpersonatingKey = "allow_while_impersonating"
)
