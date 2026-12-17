import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getImpersonation } from "@/lib/auth/current-user";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { UserDetailView } from "@/modules/admin/users/components/user-detail";
import {
  getActor,
  getImpersonationsPage,
  getUser,
} from "@/modules/admin/users/data";
import { canImpersonate } from "@/modules/admin/users/rules";

type Props = { params: Promise<{ userId: string }> };

/** The user, or null for an id that isn't one (the API would answer 400). */
async function loadUser(params: Props["params"]) {
  const { userId } = await params;
  if (!z.uuid().safeParse(userId).success) return null;
  return getUser(userId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await loadUser(params);
  return { title: user?.name || "User" };
}

export default async function UserPage({ params }: Props) {
  await requireUser(ROLE_RULES["/admin"]);
  const user = await loadUser(params);
  if (!user) notFound();
  const [actor, settings, impersonation] = await Promise.all([
    getActor(),
    getDateSettings(),
    getImpersonation(),
  ]);
  // The layout only lets a signed-in admin through, so this is a failure.
  if (!actor) throw new Error("The signed-in admin could not be loaded");
  const views = canImpersonate(actor.roles, actor.permissions)
    ? await getImpersonationsPage(user.id, 1, 5)
    : null;
  return (
    <UserDetailView
      user={user}
      actor={actor}
      settings={settings}
      views={views}
      // Starting another while viewing as someone is a write, which the API
      // refuses; stop first.
      viewing={impersonation !== null}
    />
  );
}
