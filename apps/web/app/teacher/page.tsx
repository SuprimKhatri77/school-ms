import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";

export const metadata: Metadata = {
  title: "Teacher",
};

// The teacher dashboard is built in the next phase; this keeps the route protected.
export default async function TeacherPage() {
  const user = await requireUser(ROLE_RULES["/teacher"]);

  return (
    <AppShell user={user} title="Teacher">
      <p className="text-sm text-muted-foreground">
        Signed in as {user.name}. Only teachers can see this page.
      </p>
    </AppShell>
  );
}
