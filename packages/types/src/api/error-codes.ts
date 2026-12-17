import { z } from "zod";

// Mirrors the API's constants/error_codes.go, so change both together. Codes
// marked "starter" aren't returned yet; they're kept for features most projects
// add (pagination, ID params).
export const ErrorCodeSchema = z.enum([
  "INTERNAL_SERVER_ERROR",
  "VALIDATION_FAILED",
  "UNAUTHORIZED",
  "INVALID_PAGE_PARAMETER", // starter
  "INVALID_ID_FORMAT",
  "INVALID_QUERY_PARAM",
  "PAGE_NOT_FOUND", // starter
  "RATE_LIMITED",
  "SERVICE_UNAVAILABLE",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "INVALID_CREDENTIALS",
  "INVALID_EMAIL", // starter
  "INVALID_PASSWORD", // starter
  "INVALID_TOKEN",
  "TOKEN_EXPIRED", // starter
  "TOKEN_NOT_PROVIDED",
  "FORBIDDEN",
  "USER_NOT_FOUND",
  "USER_ALREADY_EXISTS",
  "ROLE_CHANGE_FORBIDDEN",
  "LAST_SUPERADMIN",
  "IMPERSONATION_READ_ONLY",
  "IMPERSONATION_NOT_ALLOWED",
  "NOT_IMPERSONATING",
  "PERMISSION_REQUIRES_ADMIN",
  "NOT_FOUND",
  "ALREADY_EXISTS",
  "IN_USE",
  "INVALID_REFERENCE",
  "INSTITUTION_NOT_CONFIGURED",
  "INVALID_DATES",
  "DATES_OVERLAP",
  "DATES_OUTSIDE_YEAR",
  "TERM_MISMATCH",
  "ADVANCES_BY_LOCKED",
  "NOT_A_TEACHER",
  "NOT_A_STUDENT",
  "SECTION_FULL",
  "ALREADY_ENROLLED",
  "ROUND_PERIOD_LOCKED",
  "FORM_LOCKED",
  "INVALID_RESET_TOKEN",
  "EMAIL_NOT_VERIFIED",
  "INVALID_VERIFICATION_TOKEN",
]);

export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
