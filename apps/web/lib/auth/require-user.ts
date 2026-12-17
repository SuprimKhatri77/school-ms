import type { User } from "@repo/types";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  isAllowed,
  PATHNAME_HEADER,
  type RouteRule,
  safeNextPath,
  SESSION_EXPIRED_PATH,
  SESSION_REFRESH_PATH,
} from "@/lib/auth/routes";
import { REFRESH_TOKEN_COOKIE, SESSION_REFRESHED_COOKIE } from "./cookies";
import { fetchCurrentUser } from "./current-user";

/**
 * Loads the user for a protected page. proxy.ts only decodes tokens, so this is
 * the check the API has verified, including the roles stored in the database.
 */
export async function requireUser(
  rule: RouteRule = "signed-in",
): Promise<User> {
  const user = await fetchCurrentUser();
  if (!user) {
    // The API rejected a token the proxy accepted, most often because the
    // user's roles changed. A refresh gets a token with the current roles.
    if (await canRefresh()) {
      const next = safeNextPath((await headers()).get(PATHNAME_HEADER));
      redirect(`${SESSION_REFRESH_PATH}?next=${encodeURIComponent(next)}`);
    }
    redirect(SESSION_EXPIRED_PATH);
  }
  if (!isAllowed(user.roles, rule)) {
    redirect("/");
  }
  return user;
}

/**
 * Whether a refresh might help: there's a session to refresh, and the user
 * hasn't just come back from one. A token rejected right after a refresh won't
 * be fixed by another, so the session is treated as over instead of looping.
 */
async function canRefresh(): Promise<boolean> {
  const cookieStore = await cookies();
  return (
    Boolean(cookieStore.get(REFRESH_TOKEN_COOKIE)?.value) &&
    !cookieStore.get(SESSION_REFRESHED_COOKIE)
  );
}
