import { ClipboardTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { BackToApplications } from "@/modules/apply/components/application-detail";

export default function ApplicationNotFound() {
  return (
    <>
      <BackToApplications />
      <EmptyState
        icon={<ClipboardTextIcon />}
        title="This application doesn't exist"
        action={
          <Link
            href="/apply"
            className={buttonVariants({ variant: "outline" })}
          >
            See your applications
          </Link>
        }
      >
        It may have been deleted, or it isn&apos;t yours.
      </EmptyState>
    </>
  );
}
