import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { MyEnrollmentsSkeleton } from "@/modules/student/components/my-enrollments";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <MyEnrollmentsSkeleton />
    </>
  );
}
