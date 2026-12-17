import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import {
  MyCourses,
  MyCoursesSkeleton,
} from "@/modules/teacher/components/my-courses";

export const metadata: Metadata = {
  title: "My courses",
};

export default async function TeacherPage() {
  await requireUser(ROLE_RULES["/teacher"]);

  return (
    <>
      <PageHeader
        title="My courses"
        description="What you teach, and to whom."
      />
      <SectionBoundary what="your courses">
        <Suspense fallback={<MyCoursesSkeleton />}>
          <MyCourses />
        </Suspense>
      </SectionBoundary>
    </>
  );
}
