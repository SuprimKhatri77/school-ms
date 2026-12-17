import { requireUser } from "@/lib/auth/require-user";
import { AREAS, type Area } from "@/lib/nav/areas";
import { AppShell } from "./app-shell";

/**
 * The layout of one area: checks the user may open it, then frames its pages
 * in the shell. Pages that load data check again (requireUser is cached per
 * request), because a layout isn't re-run when moving between its pages.
 */
export async function AreaLayout({
  area,
  children,
}: {
  area: Area["key"];
  children: React.ReactNode;
}) {
  const rule = AREAS.find((candidate) => candidate.key === area)!.rule;
  const user = await requireUser(rule);
  return (
    <AppShell user={user} area={area}>
      {children}
    </AppShell>
  );
}
