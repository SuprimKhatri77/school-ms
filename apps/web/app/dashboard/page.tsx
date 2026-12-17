import { HourglassMediumIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/states/empty-state";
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
        <EmptyState icon={<HourglassMediumIcon />} title="Waiting for access">
          Your account is ready. The school office gives each person access to
          what they need, as a student, teacher or staff member. Once they have,
          your pages show up in the menu.
        </EmptyState>
      )}
      <LogoutAllDevices />
    </>
  );
}
