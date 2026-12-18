import { ClipboardTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default function AssignmentNotFound() {
  return (
    <>
      <EmptyState
        icon={<ClipboardTextIcon />}
        title="This assignment doesn't exist"
        action={
          <Link
            href="/teacher"
            className={buttonVariants({ variant: "outline" })}
          >
            See my courses
          </Link>
        }
      >
        This assignment doesn&apos;t exist, was deleted, or isn&apos;t one of
        your courses.
      </EmptyState>
    </>
  );
}
