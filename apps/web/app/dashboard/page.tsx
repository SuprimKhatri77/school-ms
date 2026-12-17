import { HourglassMediumIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { areasForRoles } from "@/lib/nav/areas";
import { LogoutAllDevices } from "@/modules/auth/components/logout-all-devices";

export const metadata: Metadata = {
  title: "Account",
};

/** Everyone's account page, and the home of users who have no role yet. */
export default async function AccountPage() {
  const user = await requireUser();
  const hasArea = areasForRoles(user.roles).some(
    (area) => area.key !== "account",
  );

  return (
    <>
      <PageHeader title="Account" description={`Signed in as ${user.email}.`} />
      {hasArea ? null : (
        <>
          <EmptyState icon={<HourglassMediumIcon />} title="Waiting for access">
            Your account is ready. The school office gives each person access to
            what they need, as a student, teacher or staff member. Once they
            have, your pages show up in the menu.
          </EmptyState>
          <section aria-labelledby="apply-heading" className="space-y-2">
            <h2 id="apply-heading" className="text-[15px] font-semibold">
              Applying to the school?
            </h2>
            <p className="max-w-prose text-sm text-muted-foreground">
              Start or continue an application for admission.
            </p>
            <Link
              href="/apply"
              className={buttonVariants({ variant: "outline" })}
            >
              Go to applications
            </Link>
          </section>
        </>
      )}
      <LogoutAllDevices />
    </>
  );
}
