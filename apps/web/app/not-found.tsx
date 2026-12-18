import Link from "next/link";
import { plexSerif } from "@/lib/fonts";
import { ApplyButton } from "@/modules/site/components/apply-button";

/** The pages families look for most, offered instead of a dead end. */
const POPULAR = [
  { href: "/admissions", label: "Admissions" },
  { href: "/admissions/fees", label: "Fees" },
  { href: "/notices", label: "Notices" },
  { href: "/calendar", label: "Calendar" },
  { href: "/contact", label: "Contact" },
];

/**
 * Watermelon's error-6: a grey panel whose grid fades toward a large 404,
 * with the most-visited pages as chips and one way home. Uses the site's
 * palette, so it stays light like the public pages.
 */
export default function NotFound() {
  return (
    <main
      className={`${plexSerif.variable} site-theme flex flex-1 items-center bg-background px-4 py-16 text-foreground`}
    >
      <div className="relative mx-auto grid w-full max-w-[1000px] items-center gap-6 overflow-hidden rounded-[26px] bg-tint p-6 sm:p-10 md:grid-cols-[minmax(0,1fr)_auto]">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(0_0_0/0.045)_1px,transparent_1px),linear-gradient(90deg,rgb(0_0_0/0.045)_1px,transparent_1px)] mask-[radial-gradient(circle_at_70%_50%,#000,transparent_75%)] bg-size-[32px_32px]"
        />
        <div className="relative grid gap-3.5">
          <h1 className="font-serif text-[28px] leading-tight sm:text-[36px]">
            This page has moved, or never existed.
          </h1>
          <p className="max-w-[56ch] text-[15px] text-muted-foreground">
            The address may be from the old website. These are the pages
            families open most.
          </p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {POPULAR.map((page) => (
              <li key={page.href}>
                <Link
                  href={page.href}
                  className="inline-block rounded-full bg-background px-3 py-1.5 text-[13.5px] shadow-(--shadow-raised) outline-none transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-1">
            <ApplyButton href="/">Back to the home page</ApplyButton>
          </div>
        </div>
        <p
          aria-hidden
          className="relative font-serif text-[clamp(80px,14vw,150px)] leading-none tracking-[-0.03em] text-[#8d949b] tabular-nums"
        >
          404
        </p>
      </div>
    </main>
  );
}
