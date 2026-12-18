import { ClipboardTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default function AssignmentNotFound() {
  return (
    <EmptyState
      icon={<ClipboardTextIcon />}
      title="This assignment doesn't exist"
      action={
        <Link
          href="/student/assignments"
          className={buttonVariants({ variant: "outline" })}
        >
          See my assignments
        </Link>
      }
    >
      This assignment doesn&apos;t exist, isn&apos;t published, or isn&apos;t
      one of your subjects.
    </EmptyState>
  );
}
