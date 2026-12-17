import { getAdminOverview } from "../data";
import { AdminStats, AdminStatsSkeleton } from "./admin-stats";
import { CurrentYear, CurrentYearSkeleton } from "./current-year";
import { SetupChecklist } from "./setup-checklist";

export async function AdminOverviewSections() {
  const overview = await getAdminOverview();
  return (
    <>
      <AdminStats overview={overview} />
      <CurrentYear overview={overview} />
      <SetupChecklist overview={overview} />
    </>
  );
}

export function AdminOverviewSkeleton() {
  return (
    <>
      <AdminStatsSkeleton />
      <CurrentYearSkeleton />
    </>
  );
}
