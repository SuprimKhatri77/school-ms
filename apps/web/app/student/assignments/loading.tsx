import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { MyAssignmentsSkeleton } from "@/modules/student/components/my-assignments";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <MyAssignmentsSkeleton />
    </>
  );
}
