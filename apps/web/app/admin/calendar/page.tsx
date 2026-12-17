import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getAcademicYears } from "@/modules/admin/calendar/data";

export const metadata: Metadata = {
  title: "Academic calendar",
};

/**
 * Opens the current year (or the latest, if none is current) so the pane is
 * never empty. With no years yet the pane says so beside the list's own
 * "Add a year" prompt. The list and the header are the layout's.
 */
export default async function CalendarPage() {
  await requireUser(ROLE_RULES["/admin"]);
  // The layout's list makes the same request; cache() shares it. If it fails
  // the list shows the error with a retry, so the pane stays quiet.
  const years = await getAcademicYears().catch(() => null);
  if (years === null) return null;
  const open = years.find((year) => year.is_current) ?? years[0];
  if (open) redirect(`/admin/calendar/${open.id}`);

  return (
    <p className="text-sm text-muted-foreground">
      Once a year is added, its terms show here on a timeline.
    </p>
  );
}
