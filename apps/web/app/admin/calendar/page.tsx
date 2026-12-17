import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { AddYearButton } from "@/modules/admin/calendar/components/year-dialogs";
import {
  YearList,
  YearListSkeleton,
} from "@/modules/admin/calendar/components/year-list";

export const metadata: Metadata = {
  title: "Academic calendar",
};

export default async function CalendarPage() {
  await requireUser(ROLE_RULES["/admin"]);

  return (
    <>
      <PageHeader
        title="Academic calendar"
        description="The school's years and their terms. The current year is the one the app shows by default."
        actions={<AddYearButton variant="outline" />}
      />
      <SectionBoundary what="the academic years">
        <Suspense fallback={<YearListSkeleton />}>
          <YearList />
        </Suspense>
      </SectionBoundary>
    </>
  );
}
