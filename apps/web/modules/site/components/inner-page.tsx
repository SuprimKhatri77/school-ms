import Link from "next/link";
import type { Photo } from "@/content/site/types";
import { cn } from "@/lib/utils";
import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import { crumbFor, navSections, nextInSection } from "../navigation";
import { ArrowLink, SitePhoto } from "./blocks";

/**
 * The top of an inner page: the title set large in the serif, the lead beside
 * it, and the page's photo across the column when it has one.
 */
export function PageHero({
  title,
  lead,
  photo,
  path,
  children,
}: {
  title: string;
  lead?: string;
  photo?: Photo;
  /** The page's address, for the link back to its section. */
  path?: string;
  children?: React.ReactNode;
}) {
  const crumb = path ? crumbFor(path) : undefined;
  return (
    <div className="border-b border-border">
      <div className="site-wrap grid gap-6 pt-10 pb-10 sm:pt-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16">
        <div className="site-rise">
          {crumb ? (
            <Link
              href={crumb.href}
              className="group mb-4 inline-flex items-center gap-1.5 rounded-sm text-[14px] text-muted-foreground outline-none transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeftIcon
                aria-hidden
                className="size-3.5 transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transition-none"
              />
              {crumb.label}
            </Link>
          ) : null}
          <h1 className="font-serif text-[38px] leading-[1.06] tracking-[-0.015em] text-balance sm:text-[48px] lg:text-[58px]">
            {title}
          </h1>
        </div>
        {lead || children ? (
          <div className="site-rise space-y-5 [animation-delay:80ms] lg:pb-2">
            {lead ? (
              <p className="max-w-[52ch] text-[18px] leading-relaxed text-muted-foreground">
                {lead}
              </p>
            ) : null}
            {children}
          </div>
        ) : null}
      </div>
      {photo ? (
        <div className="site-wrap site-rise pb-10 [animation-delay:160ms]">
          <SitePhoto
            photo={photo}
            priority
            className="aspect-[16/9] rounded-sm sm:aspect-[21/8]"
            sizes="(min-width: 1376px) 1280px, 100vw"
          />
        </div>
      ) : null}
    </div>
  );
}

/** The section's pages beside an inner page, the current one marked. */
export function SideNav({ path }: { path: string }) {
  const section = navSections().find((item) =>
    item.links.some((link) => link.href === path),
  );
  if (!section || section.links.length < 2) return null;
  return (
    <nav
      aria-label={section.title}
      className="lg:sticky lg:top-[calc(var(--site-header-height)+32px)]"
    >
      <p className="font-serif text-[20px]">
        <Link
          href={section.href}
          className="rounded-sm outline-none hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {section.title}
        </Link>
      </p>
      <ul className="mt-3 border-t border-border">
        {section.links.map((link) => {
          const current = link.href === path;
          return (
            <li key={link.href} className="border-b border-border">
              <Link
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "block rounded-sm py-2.5 text-[15px] outline-none transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  current ? "font-medium text-link" : "text-muted-foreground",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * An inner page's body: the section's pages on the left, the content on the
 * right, and a link to the section's next page at the foot.
 */
export function InnerBody({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  const next = nextInSection(path);
  return (
    <div className="site-wrap grid gap-12 py-14 lg:grid-cols-[minmax(200px,1fr)_minmax(0,4fr)] lg:gap-16 lg:py-16">
      <aside className="order-last lg:order-first">
        <SideNav path={path} />
      </aside>
      <div className="min-w-0 max-w-[1100px] space-y-16">
        {children}
        {next ? (
          <div className="border-t border-border-strong pt-6">
            <p className="text-[14px] text-muted-foreground">Next</p>
            <ArrowLink
              href={next.href}
              className="mt-1 font-serif text-[26px] font-normal"
            >
              {next.label}
            </ArrowLink>
          </div>
        ) : null}
      </div>
    </div>
  );
}
