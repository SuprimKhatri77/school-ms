import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { DueSoon } from "@/modules/student/components/due-soon";
import {
  MyEnrollments,
  MyEnrollmentsSkeleton,
} from "@/modules/student/components/my-enrollments";

export const metadata: Metadata = {
  title: "My classes",
};

export default async function StudentPage() {
  await requireUser(ROLE_RULES["/student"]);

  return (
    <>
      <PageHeader
        title="My classes"
        description="Your class this year, its subjects and who teaches them."
      />
      <SectionBoundary what="your classes">
        <Suspense fallback={<MyEnrollmentsSkeleton />}>
          <MyEnrollments />
        </Suspense>
      </SectionBoundary>
      <Suspense fallback={null}>
        <DueSoon />
      </Suspense>
    </>
  );
}
