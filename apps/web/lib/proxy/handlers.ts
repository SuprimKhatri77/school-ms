import type { NextRequest, NextResponse } from "next/server";
import { userFromAccessToken } from "@/lib/auth/claims";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  SESSION_REFRESHED_COOKIE,
} from "@/lib/auth/cookies";
import { isAllowed, LOGIN_PATH, type RouteRule } from "@/lib/auth/routes";
import {
  clearAuthCookies,
  refreshForAuthRoute,
  refreshForProtectedRoute,
} from "./auth";
import { continueRequest, redirectHome, redirectTo } from "./redirects";

export async function handleAuthRoute(
  req: NextRequest,
  requestHeaders: Headers,
): Promise<NextResponse> {
  // The API rejected this session. The token can still look valid here, because
  // the proxy only decodes it, so redirecting back would loop forever.
  if (req.nextUrl.searchParams.has("expired")) {
    const response = continueRequest(requestHeaders);
    clearAuthCookies(response);
    return response;
  }

  const refreshToken = req.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) {
    return continueRequest(requestHeaders);
  }

  const accessToken = req.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  if (accessToken) {
    const user = userFromAccessToken(accessToken);
    if (user) {
      return redirectHome(req, user.roles);
    }
  }

  return refreshForAuthRoute(refreshToken, req, requestHeaders);
}

export async function handleProtectedRoute(
  req: NextRequest,
  requestHeaders: Headers,
  rule: RouteRule,
): Promise<NextResponse> {
  const accessToken = req.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = req.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!refreshToken) {
    return redirectTo(req, LOGIN_PATH);
  }

  if (accessToken) {
    const user = userFromAccessToken(accessToken);
    if (user && isAllowed(user.roles, rule)) {
      return continueRequest(requestHeaders);
    }
    // Just refreshed, so the roles are current: the user lacks this one.
    if (user && req.cookies.has(SESSION_REFRESHED_COOKIE)) {
      return redirectTo(req, "/");
    }
  }

  // Missing, expired, or without the page's role. The token's roles can be out
  // of date, such as when an admin has just granted one, so refresh before
  // deciding; refreshForProtectedRoute sends the user home if it still lacks it.
  return refreshForProtectedRoute(refreshToken, req, requestHeaders, rule);
}
