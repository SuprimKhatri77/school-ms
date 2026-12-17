import {
  getApiV1AdminImpersonations,
  getApiV1AdminUsers,
  getApiV1AdminUsersById,
} from "@repo/api-client/server";
import type {
  AdminUser,
  AdminUserDetail,
  ImpersonationSession,
  PaginationMeta,
  Permission,
  UserRole,
} from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { ApiRequestError, apiDataOrNull } from "@/lib/api/server-data";
import { fetchCurrentUser } from "@/lib/auth/current-user";

export const USERS_PER_PAGE = 50;
export const IMPERSONATIONS_PER_PAGE = 50;

const requestError = (
  response: Response | undefined,
  error: unknown,
): ApiRequestError =>
  new ApiRequestError(
    response?.status,
    (error as { code?: string } | undefined)?.code,
  );

/** One page of users, newest first, optionally searched and of one role. */
export const getUsersPage = cache(
  async (
    q: string | undefined,
    role: UserRole | undefined,
    page: number,
  ): Promise<{ users: AdminUser[]; meta: PaginationMeta }> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1AdminUsers({
      client,
      cache: "no-store",
      query: { q, role, page, limit: USERS_PER_PAGE },
    });
    if (error || !data?.data || !data.meta) throw requestError(response, error);
    return { users: data.data as AdminUser[], meta: data.meta };
  },
);

/** A user with their recent role and permission changes, or null. */
export const getUser = cache(
  async (id: string): Promise<AdminUserDetail | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1AdminUsersById({ client, cache: "no-store", path: { id } }),
    )) as AdminUserDetail | null;
  },
);

/** The signed-in admin as the rules below need them. */
export type Actor = {
  id: string;
  roles: UserRole[];
  permissions: Permission[];
};

/**
 * The signed-in admin's roles and permissions, read from the database like
 * the API does, so the screens offer only what the API will allow. The access
 * token has no permissions, hence the user lookup.
 */
export const getActor = cache(async (): Promise<Actor | null> => {
  const me = await fetchCurrentUser();
  if (!me) return null;
  const user = await getUser(me.id);
  if (!user) return null;
  return { id: user.id, roles: user.roles, permissions: user.permissions };
});

/**
 * One page of impersonations, newest first: everyone's for a superadmin, the
 * actor's own for an admin allowed to impersonate. Null when the actor may
 * not see them (403).
 */
export const getImpersonationsPage = cache(
  async (
    targetId: string | undefined,
    page: number,
    limit: number = IMPERSONATIONS_PER_PAGE,
  ): Promise<{
    sessions: ImpersonationSession[];
    meta: PaginationMeta;
  } | null> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1AdminImpersonations({
      client,
      cache: "no-store",
      query: { target_id: targetId, page, limit },
    });
    if (response?.status === 403) return null;
    if (error || !data?.data || !data.meta) throw requestError(response, error);
    return { sessions: data.data as ImpersonationSession[], meta: data.meta };
  },
);
