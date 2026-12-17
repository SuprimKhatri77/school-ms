import { ClipboardTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { BackToRounds } from "@/modules/admin/admissions/components/round-detail";

export default function RoundNotFound() {
  return (
    <>
      <BackToRounds />
      <EmptyState
        icon={<ClipboardTextIcon />}
        title="This round doesn't exist"
        action={
          <Link
            href="/admin/admissions"
            className={buttonVariants({ variant: "outline" })}
          >
            See all rounds
          </Link>
        }
      >
        This admission round doesn&apos;t exist or was deleted.
      </EmptyState>
    </>
  );
}
