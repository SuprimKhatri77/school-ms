import { NOTICES } from "@/content/site/notices";
import type { Notice } from "@/content/site/types";

/** Notices and events, important ones first, then newest published first. */
export function allNotices(): Notice[] {
  return [...NOTICES].sort(
    (a, b) =>
      Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
      b.date.localeCompare(a.date),
  );
}

/** One notice by its address slug, or undefined. */
export function findNotice(slug: string): Notice | undefined {
  return NOTICES.find((notice) => notice.slug === slug);
}

/** Whether an event still lies ahead (today counts). ISO dates compare as text. */
export function isUpcoming(notice: Notice, today: string): boolean {
  return Boolean(notice.eventDate && notice.eventDate >= today);
}

/** Upcoming events, soonest first. */
export function upcomingEvents(today: string): Notice[] {
  return NOTICES.filter((notice) => isUpcoming(notice, today)).sort((a, b) =>
    (a.eventDate ?? "").localeCompare(b.eventDate ?? ""),
  );
}

/** Every event, soonest first, for the calendar. */
export function allEvents(): Notice[] {
  return NOTICES.filter((notice) => notice.eventDate).sort((a, b) =>
    (a.eventDate ?? "").localeCompare(b.eventDate ?? ""),
  );
}

/** The ?type= filter value as a category, or undefined for "all". */
export function categoryFromParam(value: string | undefined) {
  const map: Record<string, Notice["category"]> = {
    notice: "Notice",
    event: "Event",
  };
  return value ? map[value] : undefined;
}

/** The map link: an OpenStreetMap search, opened in a new tab (the CSP forbids embeds). */
export function mapUrl(query: string): string {
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`;
}
