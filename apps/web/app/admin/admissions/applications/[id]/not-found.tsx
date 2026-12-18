import { ClipboardTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { BackToQueue } from "@/modules/admin/admissions/components/application-review";

export default function ApplicationNotFound() {
  return (
    <>
      <BackToQueue />
      <EmptyState
        icon={<ClipboardTextIcon />}
        title="This application doesn't exist"
        action={
          <Link
            href="/admin/admissions/applications"
            className={buttonVariants({ variant: "outline" })}
          >
            See all applications
          </Link>
        }
      >
        This application doesn&apos;t exist, or it is still a draft.
      </EmptyState>
    </>
  );
}
