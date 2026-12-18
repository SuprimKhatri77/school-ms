import type { User } from "@repo/types";
import { getImpersonation } from "@/lib/auth/current-user";
import { homePathForRoles } from "@/lib/auth/routes";
import { getPublicInstitution } from "@/lib/institution";
import { type Area, AREAS, areasForRoles } from "@/lib/nav/areas";
import { ImpersonationBanner } from "@/modules/impersonation/components/impersonation-banner";
import { ReadOnlyProvider } from "@/components/layout/read-only";
import { Breadcrumbs } from "./breadcrumbs";
import { MobileNav } from "./mobile-nav";
import { SchoolMark, SidebarContent } from "./sidebar";

/**
 * The frame of every signed-in page: a navigation rail on wide screens, a
 * top bar with a menu sheet on phones and tablets, and the page beside it,
 * full width, under a breadcrumb bar on wide screens. On wide screens the
 * rail's grey runs around the page too, and the page sits in it as a white
 * rounded sheet (Watermelon's inset frame). The sheet clips with
 * overflow: clip, not hidden, so the breadcrumb bar stays sticky.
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
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[236px_minmax(0,1fr)] lg:bg-sidebar">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-background focus:rounded-md focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-sidebar text-sidebar-foreground lg:flex">
        {sidebar}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col bg-background lg:my-2 lg:mr-2 lg:min-h-[calc(100dvh-1rem)] lg:overflow-clip lg:rounded-2xl lg:shadow-(--shadow-sheet)">
        {impersonation && (
          <ImpersonationBanner
            userName={user.name}
            impersonatorName={impersonation.impersonatorName}
            expiresAt={impersonation.expiresAt}
          />
        )}
        <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-sidebar-border bg-sidebar px-2 text-sidebar-foreground lg:hidden">
          <MobileNav title={`${area.label} navigation`}>{sidebar}</MobileNav>
          <SchoolMark name={shortName} href={homePathForRoles(user.roles)} />
        </header>
        <div className="sticky top-0 z-30 hidden h-12 shrink-0 items-center border-b border-border bg-background px-5 lg:flex">
          <Breadcrumbs area={area} />
        </div>
        <main
          id="main"
          tabIndex={-1}
          className="flex w-full flex-1 flex-col gap-5 px-4 py-4 outline-none sm:px-5 sm:py-5"
        >
          <ReadOnlyProvider readOnly={impersonation !== null}>
            {children}
          </ReadOnlyProvider>
        </main>
      </div>
    </div>
  );
}
