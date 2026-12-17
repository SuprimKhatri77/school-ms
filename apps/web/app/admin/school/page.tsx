import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import {
  InstitutionSettings,
  InstitutionSettingsSkeleton,
} from "@/modules/admin/school/components/institution-settings";

export const metadata: Metadata = {
  title: "School",
};

export default async function SchoolPage() {
  await requireUser(ROLE_RULES["/admin"]);

  return (
    <>
      <PageHeader
        title="School"
        description="Its name and contact details, and how the app shows dates and money."
      />
      <SectionBoundary what="the school's settings">
        <Suspense fallback={<InstitutionSettingsSkeleton />}>
          <InstitutionSettings />
        </Suspense>
      </SectionBoundary>
    </>
  );
}
