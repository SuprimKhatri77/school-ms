import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getPrograms } from "@/modules/admin/programs/data";

export const metadata: Metadata = {
  title: "Programs",
};

/**
 * Opens the first program so the pane is never empty. With none yet the pane
 * says so beside the list's own prompt.
 */
export default async function ProgramsPage() {
  await requireUser(ROLE_RULES["/admin"]);
  // The layout's list makes the same request; cache() shares it. If it fails
  // the list shows the error with a retry, so the pane stays quiet.
  const programs = await getPrograms().catch(() => null);
  if (programs === null) return null;
  const open = programs[0];
  if (open) redirect(`/admin/programs/${open.id}`);

  return (
    <p className="text-sm text-muted-foreground">
      Once a program is added, its levels and curriculum show here.
    </p>
  );
}
