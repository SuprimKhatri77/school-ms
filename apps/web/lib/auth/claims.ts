import type { User } from "@repo/types";
import { jwtDecode } from "jwt-decode";

type AccessTokenClaims = Omit<User, "id"> & {
  user_id: string;
  sid?: string;
  exp: number;
  /** Set on an impersonation token: who is viewing as this user. */
  act?: { sub?: string; sid?: string; name?: string };
};

/** Someone viewing the app as the token's user, read-only. */
export type Impersonation = {
  impersonatorName: string;
  /** When the impersonation token expires, in milliseconds since the epoch. */
  expiresAt: number;
};

/**
 * Reads the user from an access token. This only decodes the token, so use it
 * for UI and routing decisions; the API verifies the signature.
 */
export function userFromAccessToken(token: string): User | null {
  try {
    const { user_id, sid, name, email, roles, image_url, exp } =
      jwtDecode<AccessTokenClaims>(token);
    if (exp * 1000 < Date.now()) return null;
    // The API refuses tokens without a session ID, so treat one as expired and
    // let the proxy refresh it instead of the page failing.
    if (!sid) return null;
    // Tokens from before users could hold several roles have none; refresh them.
    if (!Array.isArray(roles)) return null;
    return { id: user_id, name, email, roles, image_url };
  } catch {
    return null;
  }
}

/**
 * Reads the impersonation an access token carries, if any. Like
 * userFromAccessToken this only decodes the token, for the banner; the API
 * enforces read-only.
 */
export function impersonationFromAccessToken(
  token: string,
): Impersonation | null {
  try {
    const { act, exp } = jwtDecode<AccessTokenClaims>(token);
    if (!act?.sub || exp * 1000 < Date.now()) return null;
    return { impersonatorName: act.name || "An admin", expiresAt: exp * 1000 };
  } catch {
    return null;
  }
}
