import { UserIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default function StudentWorkNotFound() {
  return (
    <EmptyState
      icon={<UserIcon />}
      title="This student's work doesn't exist"
      action={
        <Link
          href="/teacher"
          className={buttonVariants({ variant: "outline" })}
        >
          See my courses
        </Link>
      }
    >
      This student isn&apos;t in the assignment&apos;s class, or the assignment
      doesn&apos;t exist, was deleted, or isn&apos;t one of your courses.
    </EmptyState>
  );
}
