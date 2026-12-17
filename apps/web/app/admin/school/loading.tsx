import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { InstitutionSettingsSkeleton } from "@/modules/admin/school/components/institution-settings";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <InstitutionSettingsSkeleton />
    </>
  );
}
