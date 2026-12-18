import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { homePathForRoles } from "@/lib/auth/routes";
import { getPublicInstitution } from "@/lib/institution";
import { SchoolMark, schoolName } from "@/modules/auth/components/school-brand";
import { admissionStatus } from "../admission-status";
import { getPublicRounds } from "../data";
import { navSections } from "../navigation";
import { ApplyButton } from "./apply-button";
import { SiteMenu, SiteMenuSheet } from "./site-menu";

const quiet =
  "rounded-md px-2 py-1.5 text-[15px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The top of every public page: the school's name, the sections with their
 * menus, and on the right the calendar, sign in and the one filled action,
 * Apply. Stays at the top while the page scrolls.
 */
export async function SiteHeader() {
  const [institution, user, rounds] = await Promise.all([
    getPublicInstitution(),
    getCurrentUser(),
    getPublicRounds(),
  ]);
  const open = admissionStatus(rounds).state === "open";
  const name = schoolName(institution);
  const sections = navSections();

  const account = user ? (
    <Link href={homePathForRoles(user.roles)} className={quiet}>
      Open dashboard
    </Link>
  ) : (
    <Link href="/auth/login" className={quiet}>
      Sign in
    </Link>
  );
  const apply = (
    <ApplyButton
      href="/admissions"
      beam={open}
      className="h-10 px-4 text-[15px]"
    >
      Apply
    </ApplyButton>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="site-wrap flex h-[var(--site-header-height)] items-center gap-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3 rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <SchoolMark
            name={name}
            logoUrl={institution?.logo_url}
            className="size-9"
          />
          <span className="truncate font-serif text-[19px] leading-none">
            {name}
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-1 lg:ml-6">
          <SiteMenu sections={sections} />
        </div>
        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <Link href="/calendar" className={quiet}>
            Calendar
          </Link>
          {account}
          {apply}
        </div>
        <div className="flex items-center gap-2 lg:hidden">
          {apply}
          <SiteMenuSheet
            sections={sections}
            actions={
              <>
                <Link
                  href="/calendar"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Calendar
                </Link>
                <Link
                  href={user ? homePathForRoles(user.roles) : "/auth/login"}
                  className={buttonVariants({ variant: "outline" })}
                >
                  {user ? "Open dashboard" : "Sign in"}
                </Link>
              </>
            }
          />
        </div>
      </div>
    </header>
  );
}
