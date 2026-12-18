import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import {
  MyAssignments,
  MyAssignmentsSkeleton,
} from "@/modules/student/components/my-assignments";

export const metadata: Metadata = {
  title: "Assignments",
};

export default async function StudentAssignmentsPage() {
  await requireUser(ROLE_RULES["/student"]);

  return (
    <>
      <PageHeader
        title="Assignments"
        description="Work your teachers have set, and what you've handed in."
      />
      <SectionBoundary what="your assignments">
        <Suspense fallback={<MyAssignmentsSkeleton />}>
          <MyAssignments />
        </Suspense>
      </SectionBoundary>
    </>
  );
}
