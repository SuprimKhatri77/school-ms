import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { homePathForRoles } from "@/lib/auth/routes";
import { getPublicInstitution } from "@/lib/institution";
import { SchoolMark, schoolName } from "@/modules/auth/components/school-brand";
import { SiteNav } from "./site-nav";

/** The top of every public page: the school's name, the pages, and sign in. */
export async function SiteHeader() {
  const [institution, user] = await Promise.all([
    getPublicInstitution(),
    getCurrentUser(),
  ]);
  const name = schoolName(institution);

  return (
    <header className="relative flex h-14 items-center gap-4 border-b border-border px-4 sm:px-8 md:gap-8">
      <Link
        href="/"
        className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <SchoolMark name={name} />
        <span className="truncate text-sm font-semibold">{name}</span>
      </Link>
      <SiteNav />
      <div className="ml-auto">
        {user ? (
          <Link
            className={buttonVariants()}
            href={homePathForRoles(user.roles)}
          >
            Open dashboard
          </Link>
        ) : (
          <Link className={buttonVariants()} href="/auth/login">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
