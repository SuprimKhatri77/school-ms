import { SECTIONS } from "@/content/site/sections";

/** The first part of every public page's address: "about", "notices", … */
const SITE_ROOTS = new Set([
  ...SECTIONS.flatMap((section) => section.pages).map(
    (path) => path.split("/")[1],
  ),
  // Site pages outside the menus.
  "credits",
]);

/**
 * Whether an address is a page of the public website. Those pages are always
 * light, whatever theme the visitor picked in the dashboard (decided
 * 2026-12-18).
 */
export function isSitePath(pathname: string): boolean {
  if (pathname === "/") return true;
  return SITE_ROOTS.has(pathname.split("/")[1] ?? "");
}
