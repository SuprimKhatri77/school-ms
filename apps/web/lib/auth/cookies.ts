/** Session cookie names. The API sets them; see its session/cookies.go. */
export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";
/** The one scripts can read: it tells the client a session exists. */
export const LOGGED_IN_COOKIE = "is_logged_in";

/**
 * Set for a few seconds by the session refresh route, so a page that still gets
 * a rejected token right after refreshing sends the user to log in instead of
 * refreshing again in a loop.
 */
export const SESSION_REFRESHED_COOKIE = "session_refreshed";
export const SESSION_REFRESHED_MAX_AGE = 10;
