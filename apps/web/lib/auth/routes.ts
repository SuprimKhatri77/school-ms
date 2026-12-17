import type { UserRole } from "@repo/types";

/**
 * Who may open a page: users holding any one of the roles, or every signed-in
 * user, including one with no roles yet.
 */
export type RouteRule = readonly UserRole[] | "signed-in";

/**
 * The only place to protect a page: add its path here with its rule. proxy.ts
 * runs on every page, so nothing else needs changing. The API checks every
 * request again, so this only decides what to show.
 */
export const ROLE_RULES: Record<string, RouteRule> = {
  "/admin": ["admin", "superadmin"],
  "/teacher": ["teacher"],
  "/student": ["student"],
  "/dashboard": "signed-in",
  // Not ["applicant"]: starting an application grants that role, but the
  // access token in hand doesn't carry it yet, and a new user has no role.
  "/apply": "signed-in",
};

/** Whether a user holding roles may open a page with rule. */
export function isAllowed(
  roles: readonly UserRole[],
  rule: RouteRule,
): boolean {
  return rule === "signed-in" || rule.some((role) => roles.includes(role));
}

export const UNAUTHENTICATED_ONLY_ROUTES = ["/auth"];

/**
 * Exceptions to the above. Someone logged in can still follow a link from an
 * email, such as when they're logged in on this device as another account.
 */
export const OPEN_AUTH_ROUTES = ["/auth/reset-password", "/auth/verify-email"];

/** The login page. */
export const LOGIN_PATH = "/auth/login";

/** Sends the user to log in again, clearing a session the API has rejected. */
export const SESSION_EXPIRED_PATH = `${LOGIN_PATH}?expired=1`;

/**
 * Refreshes the session in the proxy, then returns to `next`. A page goes here
 * when the API rejects an access token the proxy thought was fine, such as one
 * revoked because the user's roles changed. A truly ended session fails the
 * refresh and lands on SESSION_EXPIRED_PATH instead.
 */
export const SESSION_REFRESH_PATH = "/session/refresh";

/** The request header the proxy sets to the page's path and query. */
export const PATHNAME_HEADER = "x-pathname";

/**
 * A same-site path to return to, or "/". The path is resolved the way the
 * browser would, against a placeholder origin, and kept only if it stays on that
 * origin. Plain prefix checks miss tricks like "/\t/evil.test", which browsers
 * and `new URL` read as "//evil.test".
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return "/";
  const base = "http://same-site.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return "/";
  }
  if (url.origin !== base) return "/";
  return url.pathname + url.search + url.hash;
}

/**
 * Where a user lands after logging in: the most powerful area they can use.
 * Someone with several roles can switch areas from there.
 */
export function homePathForRoles(roles: readonly UserRole[]): string {
  if (roles.includes("admin") || roles.includes("superadmin")) return "/admin";
  if (roles.includes("teacher")) return "/teacher";
  if (roles.includes("student")) return "/student";
  if (roles.includes("applicant")) return "/apply";
  return "/dashboard";
}

/** Matches a route and its children, but not /admin against /administrator. */
export function matchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isUnauthenticatedOnlyRoute(pathname: string): boolean {
  if (OPEN_AUTH_ROUTES.some((route) => matchesRoute(pathname, route))) {
    return false;
  }
  return UNAUTHENTICATED_ONLY_ROUTES.some((route) =>
    matchesRoute(pathname, route),
  );
}

export function getRouteRule(pathname: string): RouteRule | undefined {
  return Object.entries(ROLE_RULES).find(([route]) =>
    matchesRoute(pathname, route),
  )?.[1];
}
