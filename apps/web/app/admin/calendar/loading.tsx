import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { YearListSkeleton } from "@/modules/admin/calendar/components/year-list";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <YearListSkeleton />
    </>
  );
}
