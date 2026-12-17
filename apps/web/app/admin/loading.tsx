import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { AdminOverviewSkeleton } from "@/modules/admin/overview/components/admin-overview";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <AdminOverviewSkeleton />
    </>
  );
}
