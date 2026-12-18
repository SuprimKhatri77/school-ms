import { ChalkboardTeacherIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default function CourseNotFound() {
  return (
    <>
      <EmptyState
        icon={<ChalkboardTeacherIcon />}
        title="This course doesn't exist"
        action={
          <Link
            href="/teacher"
            className={buttonVariants({ variant: "outline" })}
          >
            See my courses
          </Link>
        }
      >
        This course doesn&apos;t exist, or you don&apos;t teach it.
      </EmptyState>
    </>
  );
}
