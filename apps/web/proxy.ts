import type { NextRequest, NextResponse } from "next/server";
import { contentSecurityPolicy, createNonce } from "@/lib/proxy/csp";
import { handleSessionRefresh } from "@/lib/proxy/auth";
import { handleAuthRoute, handleProtectedRoute } from "@/lib/proxy/handlers";
import { continueRequest } from "@/lib/proxy/redirects";
import {
  getRouteRule,
  isUnauthenticatedOnlyRoute,
  PATHNAME_HEADER,
  SESSION_REFRESH_PATH,
} from "@/lib/auth/routes";

export async function proxy(req: NextRequest) {
  const nonce = createNonce();
  const csp = contentSecurityPolicy(nonce);

  // Next reads the nonce from the request's policy and adds it to its scripts.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // Lets a page send the user back here after a session refresh. Set here, so a
  // client can't supply its own.
  requestHeaders.set(
    PATHNAME_HEADER,
    req.nextUrl.pathname + req.nextUrl.search,
  );

  const response = await route(req, requestHeaders);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

function route(
  req: NextRequest,
  requestHeaders: Headers,
): NextResponse | Promise<NextResponse> {
  const { pathname } = req.nextUrl;

  if (pathname === SESSION_REFRESH_PATH) {
    return handleSessionRefresh(req);
  }

  if (isUnauthenticatedOnlyRoute(pathname)) {
    return handleAuthRoute(req, requestHeaders);
  }

  const rule = getRouteRule(pathname);
  if (!rule) {
    return continueRequest(requestHeaders);
  }

  return handleProtectedRoute(req, requestHeaders, rule);
}

export const config = {
  // Every page, so that ROLE_RULES in lib/auth/routes.ts is the only place
  // to protect one, and every page gets a CSP nonce. Skips API routes and static
  // files.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
