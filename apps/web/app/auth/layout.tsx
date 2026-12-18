import Link from "next/link";
import { getPublicInstitution } from "@/lib/institution";
import {
  AUDIENCES,
  SchoolMark,
  TodayDate,
  schoolName,
} from "@/modules/auth/components/school-brand";

/**
 * Auth pages: on wide screens a side panel with the school and today's date
 * beside the form; on phones the school mark sits on top of the form.
 */
export default async function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const name = schoolName(await getPublicInstitution());

  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-1">
      <aside className="flex items-center gap-2.5 border-b border-border bg-sidebar px-4 py-3 sm:px-8 lg:flex-col lg:items-stretch lg:justify-between lg:gap-10 lg:border-r lg:border-b-0 lg:p-10">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 self-start rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring lg:self-start"
        >
          <SchoolMark name={name} className="size-7" />
          <span className="truncate text-sm font-semibold">{name}</span>
        </Link>
        {/* What each kind of account finds here; wide screens only. */}
        <section
          aria-labelledby="who-signs-in"
          className="hidden max-w-sm space-y-4 lg:block"
        >
          <h2 id="who-signs-in" className="text-[15px] font-semibold">
            Who signs in here
          </h2>
          <ul className="space-y-4">
            {AUDIENCES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0 text-primary"
                />
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <TodayDate className="ml-auto hidden sm:flex lg:ml-0" />
      </aside>
      <main className="flex items-start justify-center px-4 py-10 sm:px-8 lg:items-center">
        <div className="w-full max-w-[380px]">{children}</div>
      </main>
    </div>
  );
}
