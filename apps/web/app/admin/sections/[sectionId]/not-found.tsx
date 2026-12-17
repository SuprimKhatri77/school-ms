import { ChalkboardTeacherIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { BackToSections } from "@/modules/admin/sections/components/section-detail";

export default function SectionNotFound() {
  return (
    <>
      <BackToSections />
      <EmptyState
        icon={<ChalkboardTeacherIcon />}
        title="This section doesn't exist"
        action={
          <Link
            href="/admin/sections"
            className={buttonVariants({ variant: "outline" })}
          >
            See all sections
          </Link>
        }
      >
        This section doesn&apos;t exist or was deleted.
      </EmptyState>
    </>
  );
}
