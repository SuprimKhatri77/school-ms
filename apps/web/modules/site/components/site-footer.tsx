import Link from "next/link";
import { getPublicInstitution } from "@/lib/institution";
import { schoolName, TodayDate } from "@/modules/auth/components/school-brand";
import { NAV_ITEMS } from "@/modules/site/content";

const linkClass =
  "rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";

/**
 * The foot of every public page: the school's contact details, the pages
 * again, today's date and, while developing, a link to the API docs.
 */
export async function SiteFooter() {
  const institution = await getPublicInstitution();
  const name = schoolName(institution);
  // The API turns docs off in production by default.
  const docsUrl =
    process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_URL
      ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1/docs/`
      : null;

  return (
    <footer className="border-t border-border bg-tint px-4 py-8 text-sm sm:px-8">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-1.5">
          <p className="font-semibold">{name}</p>
          {institution?.address ? (
            <p className="text-muted-foreground">{institution.address}</p>
          ) : null}
          {institution?.phone ? (
            <p>
              <a
                className={linkClass}
                href={`tel:${institution.phone.replace(/\s/g, "")}`}
              >
                {institution.phone}
              </a>
            </p>
          ) : null}
          {institution?.email ? (
            <p>
              <a className={linkClass} href={`mailto:${institution.email}`}>
                {institution.email}
              </a>
            </p>
          ) : null}
        </div>
        <nav aria-label="Footer">
          <ul className="space-y-1.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link className={linkClass} href={item.href}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-1.5">
          <TodayDate />
          <p>
            <Link className={linkClass} href="/auth/login">
              Sign in
            </Link>
          </p>
          {docsUrl ? (
            <p>
              <a
                className={linkClass}
                href={docsUrl}
                target="_blank"
                rel="noreferrer"
              >
                API docs
              </a>
            </p>
          ) : null}
        </div>
      </div>
      <p className="mt-8 border-t border-border pt-4 text-[12.5px] text-muted-foreground">
        © {new Date().getFullYear()} {name}
      </p>
    </footer>
  );
}
