import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { MyCoursesSkeleton } from "@/modules/teacher/components/my-courses";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <MyCoursesSkeleton />
    </>
  );
}
