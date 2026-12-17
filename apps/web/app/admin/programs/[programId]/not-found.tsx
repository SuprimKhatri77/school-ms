import { GraduationCapIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { BackToPrograms } from "@/modules/admin/programs/components/program-detail";

export default function ProgramNotFound() {
  return (
    <>
      <BackToPrograms />
      <EmptyState
        icon={<GraduationCapIcon />}
        title="This program doesn't exist"
        action={
          <Link
            href="/admin/programs"
            className={buttonVariants({ variant: "outline" })}
          >
            See all programs
          </Link>
        }
      >
        It may have been deleted, or the link is wrong.
      </EmptyState>
    </>
  );
}
