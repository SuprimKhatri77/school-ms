import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getPublicInstitution } from "@/lib/institution";
import {
  AdminOverviewSections,
  AdminOverviewSkeleton,
} from "@/modules/admin/overview/components/admin-overview";

export const metadata: Metadata = {
  title: "Overview",
};

export default async function AdminPage() {
  const [, institution] = await Promise.all([
    requireUser(ROLE_RULES["/admin"]),
    getPublicInstitution(),
  ]);

  return (
    <>
      <PageHeader
        title="Overview"
        description={
          institution
            ? `${institution.name}: this year, and what's left to set up.`
            : "Set up the school to start using the app."
        }
      />
      <SectionBoundary what="the overview">
        <Suspense fallback={<AdminOverviewSkeleton />}>
          <AdminOverviewSections />
        </Suspense>
      </SectionBoundary>
    </>
  );
}
