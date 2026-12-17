import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";

export const metadata: Metadata = {
  title: "Student",
};

// The student dashboard is built in the next phase; this keeps the route protected.
export default async function StudentPage() {
  const user = await requireUser(ROLE_RULES["/student"]);

  return (
    <AppShell user={user} title="Student">
      <p className="text-sm text-muted-foreground">
        Signed in as {user.name}. Only students can see this page.
      </p>
    </AppShell>
  );
}
