import { UsersIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { BackToUsers } from "@/modules/admin/users/components/user-detail";

export default function UserNotFound() {
  return (
    <>
      <BackToUsers />
      <EmptyState
        icon={<UsersIcon />}
        title="This user doesn't exist"
        action={
          <Link
            href="/admin/users"
            className={buttonVariants({ variant: "outline" })}
          >
            See all users
          </Link>
        }
      >
        This user doesn&apos;t exist or was deleted.
      </EmptyState>
    </>
  );
}
