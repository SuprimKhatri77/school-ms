import type { User } from "@repo/types";
import { getImpersonation } from "@/lib/auth/current-user";
import { homePathForRoles } from "@/lib/auth/routes";
import { getPublicInstitution } from "@/lib/institution";
import { type Area, AREAS, areasForRoles } from "@/lib/nav/areas";
import { ImpersonationBanner } from "@/modules/impersonation/components/impersonation-banner";
import { MobileNav } from "./mobile-nav";
import { SchoolMark, SidebarContent } from "./sidebar";

/**
 * The frame of every signed-in page: a navigation rail on wide screens, a
 * top bar with a menu sheet on phones and tablets, and the page beside it.
 * Pages render their own header (PageHeader) inside.
 */
export async function AppShell({
  user,
  area: areaKey,
  children,
}: {
  user: User;
  area: Area["key"];
  children: React.ReactNode;
}) {
  const [impersonation, institution] = await Promise.all([
    getImpersonation(),
    getPublicInstitution(),
  ]);
  const area = AREAS.find((candidate) => candidate.key === areaKey)!;
  const areas = areasForRoles(user.roles);
  const schoolName = institution?.name || "School MS";
  // The phone bar is narrow; the short name fits there.
  const shortName = institution?.short_name || schoolName;
  const sidebar = (
    <SidebarContent
      user={user}
      area={area}
      areas={areas}
      schoolName={schoolName}
    />
  );

  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        {sidebar}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {impersonation && (
          <ImpersonationBanner
            userName={user.name}
            impersonatorName={impersonation.impersonatorName}
            expiresAt={impersonation.expiresAt}
          />
        )}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-sidebar-border bg-sidebar px-2 text-sidebar-foreground lg:hidden">
          <MobileNav title={`${area.label} navigation`}>{sidebar}</MobileNav>
          <SchoolMark name={shortName} href={homePathForRoles(user.roles)} />
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-6 outline-none sm:px-8 sm:py-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
