import { PAGES } from "@/content/site/pages";
import { CODED_PAGE_TITLES, SECTIONS } from "@/content/site/sections";

export type NavLink = { href: string; label: string };

export type NavSection = {
  title: string;
  href: string;
  summary: string;
  links: NavLink[];
};

/** A page's short title for menus, by its address. */
export function navLabel(path: string): string {
  const page = PAGES[path];
  return page?.navTitle ?? page?.title ?? CODED_PAGE_TITLES[path] ?? path;
}

/** The site's sections with their pages' menu titles, for the header and footer. */
export function navSections(): NavSection[] {
  return SECTIONS.map((section) => ({
    title: section.title,
    href: section.href,
    summary: section.summary,
    links: section.pages.map((href) => ({ href, label: navLabel(href) })),
  }));
}

/**
 * The page after this one in its section, then the section's first page: the
 * "Next" link at the foot of an inner page. Null on a one-page section.
 */
export function nextInSection(path: string): NavLink | null {
  const section = SECTIONS.find((item) => item.pages.includes(path));
  if (!section || section.pages.length < 2) return null;
  const index = section.pages.indexOf(path);
  const next = section.pages[(index + 1) % section.pages.length];
  return next ? { href: next, label: navLabel(next) } : null;
}

/**
 * The page before this one in its section, for the "Previous" card at the
 * foot of an inner page. Null on the section's first page.
 */
export function prevInSection(path: string): NavLink | null {
  const section = SECTIONS.find((item) => item.pages.includes(path));
  const index = section ? section.pages.indexOf(path) : -1;
  const prev = index > 0 ? section?.pages[index - 1] : undefined;
  return prev ? { href: prev, label: navLabel(prev) } : null;
}

/**
 * The link above an inner page's title, back to its section: "Admissions"
 * above Fees, "Notices" above a notice. None on a section's own overview.
 */
export function crumbFor(
  path: string,
): { href: string; label: string } | undefined {
  if (path.startsWith("/notices/"))
    return { href: "/notices", label: "Notices" };
  const section = SECTIONS.find((item) => item.pages.includes(path));
  if (!section || section.href === path) return undefined;
  return { href: section.href, label: section.title };
}
