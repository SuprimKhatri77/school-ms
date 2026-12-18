package constants

// Error codes returned in APIResponse.Code. They mirror ErrorCodeSchema in
// packages/types/src/api/error-codes.ts, so change both together. Codes marked
// "starter" aren't returned yet; they're kept for features most projects add
// (pagination, ID params), so the codes exist when those features do.
const (
	// general
	InternalServerError  = "INTERNAL_SERVER_ERROR"
	ValidationFailed     = "VALIDATION_FAILED"
	Unauthorized         = "UNAUTHORIZED"
	InvalidPageParam     = "INVALID_PAGE_PARAMETER" // starter
	InvalidIDFormat      = "INVALID_ID_FORMAT"
	InvalidQueryParam    = "INVALID_QUERY_PARAM"
	PageNotFound         = "PAGE_NOT_FOUND" // starter
	RateLimited          = "RATE_LIMITED"
	ServiceUnavailable   = "SERVICE_UNAVAILABLE"
	PayloadTooLarge      = "PAYLOAD_TOO_LARGE"
	UnsupportedMediaType = "UNSUPPORTED_MEDIA_TYPE"

	// auth
	InvalidCredentials = "INVALID_CREDENTIALS"
	InvalidEmail       = "INVALID_EMAIL"    // starter
	InvalidPassword    = "INVALID_PASSWORD" // starter
	InvalidToken       = "INVALID_TOKEN"
	TokenExpired       = "TOKEN_EXPIRED" // starter
	TokenNotProvided   = "TOKEN_NOT_PROVIDED"
	Forbidden          = "FORBIDDEN"

	// user
	UserNotFound      = "USER_NOT_FOUND"
	UserAlreadyExists = "USER_ALREADY_EXISTS"

	// roles
	RoleChangeForbidden = "ROLE_CHANGE_FORBIDDEN"
	LastSuperadmin      = "LAST_SUPERADMIN"

	// impersonation
	ImpersonationReadOnly   = "IMPERSONATION_READ_ONLY"
	ImpersonationNotAllowed = "IMPERSONATION_NOT_ALLOWED"
	NotImpersonating        = "NOT_IMPERSONATING"
	PermissionRequiresAdmin = "PERMISSION_REQUIRES_ADMIN"

	// academic records (institution, years, programs, subjects, sections,
	// enrollments). NOT_FOUND, ALREADY_EXISTS and IN_USE are shared by them all;
	// the message names the record.
	NotFound                 = "NOT_FOUND"
	AlreadyExists            = "ALREADY_EXISTS"
	InUse                    = "IN_USE"
	InvalidReference         = "INVALID_REFERENCE"
	InstitutionNotConfigured = "INSTITUTION_NOT_CONFIGURED"
	InvalidDates             = "INVALID_DATES"
	DatesOverlap             = "DATES_OVERLAP"
	DatesOutsideYear         = "DATES_OUTSIDE_YEAR"
	TermMismatch             = "TERM_MISMATCH"
	AdvancesByLocked         = "ADVANCES_BY_LOCKED"
	NotATeacher              = "NOT_A_TEACHER"
	NotAStudent              = "NOT_A_STUDENT"
	SectionFull              = "SECTION_FULL"
	AlreadyEnrolled          = "ALREADY_ENROLLED"

	// admissions
	RoundPeriodLocked = "ROUND_PERIOD_LOCKED"
	FormLocked        = "FORM_LOCKED"
	RoundNotOpen      = "ROUND_NOT_OPEN"
	ApplicationLocked = "APPLICATION_LOCKED"
	RoundFull         = "ROUND_FULL"
	SectionNotInRound = "SECTION_NOT_IN_ROUND"
	SeatsTaken        = "SEATS_TAKEN"

	// assignments
	SubmissionLocked = "SUBMISSION_LOCKED"

	// file storage
	StorageUnavailable = "STORAGE_UNAVAILABLE"

	// password reset
	InvalidResetToken = "INVALID_RESET_TOKEN"

	// email verification
	EmailNotVerified         = "EMAIL_NOT_VERIFIED"
	InvalidVerificationToken = "INVALID_VERIFICATION_TOKEN"
)
