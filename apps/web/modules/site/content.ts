import { type Notice, type NoticeCategory, siteContent } from "@/content/site";

/** Notices and events, newest published first. */
export function allNotices(): Notice[] {
  return [...siteContent.notices].sort((a, b) => b.date.localeCompare(a.date));
}

/** One notice by its address slug, or undefined. */
export function findNotice(slug: string): Notice | undefined {
  return siteContent.notices.find((notice) => notice.slug === slug);
}

/** Whether an event still lies ahead (today counts). ISO dates compare as text. */
export function isUpcoming(notice: Notice, today: string): boolean {
  return Boolean(notice.eventDate && notice.eventDate >= today);
}

/** Upcoming events, soonest first. */
export function upcomingEvents(today: string): Notice[] {
  return siteContent.notices
    .filter((notice) => isUpcoming(notice, today))
    .sort((a, b) => (a.eventDate ?? "").localeCompare(b.eventDate ?? ""));
}

/** The ?type= filter value as a category, or undefined for "all". */
export function categoryFromParam(value: string | undefined) {
  const map: Record<string, NoticeCategory> = {
    notice: "Notice",
    event: "Event",
  };
  return value ? map[value] : undefined;
}

/** The map link: an OpenStreetMap search, opened in a new tab (the CSP forbids embeds). */
export function mapUrl(query: string): string {
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`;
}

/** The pages in the header, footer and phone menu. */
export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/academics", label: "Academics" },
  { href: "/admissions", label: "Admissions" },
  { href: "/notices", label: "Notices" },
  { href: "/contact", label: "Contact" },
] as const;
