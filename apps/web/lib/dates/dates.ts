import { type Calendar, CalendarSchema } from "@repo/types";
import {
  addBsDays,
  type BSDate,
  daysBetweenBs,
  formatBsDate,
  isValidBsDate,
} from "bikram-sambat-ts";

/**
 * How the app shows dates: in which calendar, and in which time zone "today"
 * and times of day are worked out. Both come from the institution's settings.
 *
 * Dates themselves are always Gregorian ISO strings ("2026-12-17") in the API
 * and in form values; Bikram Sambat only exists at the edges, where dates are
 * shown or picked.
 */
export type DateSettings = { calendar: Calendar; timeZone: string };

/** Used until the institution is set up, and when the API can't be reached. */
export const DEFAULT_DATE_SETTINGS: DateSettings = {
  calendar: "bs",
  timeZone: "Asia/Kathmandu",
};

/** Whether this runtime's Intl knows a time zone name. */
export function isKnownTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Date settings from the institution as the API sent it. A part the app can't
 * use (a missing calendar from an older API, a zone this runtime doesn't
 * know) falls back to its default instead of breaking every page.
 */
export function toDateSettings(institution: {
  calendar?: unknown;
  timezone?: unknown;
}): DateSettings {
  const calendar = CalendarSchema.safeParse(institution.calendar);
  const timeZone = institution.timezone;
  return {
    calendar: calendar.success ? calendar.data : DEFAULT_DATE_SETTINGS.calendar,
    timeZone:
      typeof timeZone === "string" && isKnownTimeZone(timeZone)
        ? timeZone
        : DEFAULT_DATE_SETTINGS.timeZone,
  };
}

/**
 * short: 2083-09-02 (BS) or 2026-12-17 (AD); medium: 2 Poush 2083 or
 * 17 Dec 2026; long: Thursday, 2 Poush 2083 or Thursday, 17 December 2026.
 */
export type DateStyle = "short" | "medium" | "long";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/**
 * The Gregorian date in an ISO string, as a Date at UTC midnight.
 *
 * Conversions work in UTC and by counting days, never through the machine's
 * local midnight: a few zones skipped whole days (Pacific/Apia lost
 * 2011-12-30), and a local-time round trip there gives the wrong date.
 */
function utcMidnight(iso: string): Date {
  const match = ISO_DATE.exec(iso);
  if (!match) throw new RangeError(`not a YYYY-MM-DD date: ${iso}`);
  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  // setUTCFullYear, unlike Date.UTC, doesn't move years below 100 into the
  // 1900s.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new RangeError(`no such date: ${iso}`);
  }
  return date;
}

/** BS 2083-01-01 is AD 2026-04-14; every other date is a day count away. */
const ANCHOR_BS: BSDate = { year: 2083, month: 1, day: 1 };
const ANCHOR_AD = utcMidnight("2026-04-14").getTime();

/**
 * The BS date for a Gregorian ISO date. Throws for malformed input and for
 * dates outside what the calendar data covers (BS 1979–2100).
 */
export function isoToBs(iso: string): BSDate {
  const days = (utcMidnight(iso).getTime() - ANCHOR_AD) / DAY_MS;
  return addBsDays(ANCHOR_BS, days);
}

/** The Gregorian ISO date for a BS date. Throws for an invalid BS date. */
export function bsToIso(date: BSDate): string {
  if (!isValidBsDate(date)) {
    throw new RangeError(
      `no such BS date: ${date.year}-${date.month}-${date.day}`,
    );
  }
  const days = daysBetweenBs(ANCHOR_BS, date);
  return new Date(ANCHOR_AD + days * DAY_MS).toISOString().slice(0, 10);
}

const BS_LAYOUTS: Record<DateStyle, string | undefined> = {
  short: undefined,
  medium: "D MMMM YYYY",
  long: "dddd, D MMMM YYYY",
};

const AD_STYLES: Record<
  Exclude<DateStyle, "short">,
  Intl.DateTimeFormatOptions
> = {
  medium: { dateStyle: "medium" },
  long: { dateStyle: "full" },
};

/**
 * Shows a Gregorian ISO date in the institution's calendar. A date the
 * calendar can't show (malformed, or beyond BS 2100) comes back unchanged
 * rather than breaking the page.
 */
export function formatDate(
  iso: string,
  calendar: Calendar,
  style: DateStyle = "medium",
): string {
  try {
    if (calendar === "bs") {
      const layout = BS_LAYOUTS[style];
      const date = isoToBs(iso);
      return layout ? formatBsDate(date, layout) : formatBsDate(date);
    }
    const date = utcMidnight(iso);
    if (style === "short") return iso;
    return new Intl.DateTimeFormat("en-GB", {
      ...AD_STYLES[style],
      timeZone: "UTC",
    }).format(date);
  } catch {
    return iso;
  }
}

/** The Gregorian date and time of day of an instant in a time zone. */
function zonedParts(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

/**
 * Today's Gregorian ISO date in a time zone. Not the browser's or the
 * server's own "today": a server set to UTC is still on yesterday for the
 * first 5 h 45 min of a day in Nepal.
 */
export function todayIso(timeZone: string, now: Date = new Date()): string {
  return zonedParts(now, timeZone).date;
}

/**
 * Shows an instant (an API timestamp) as a date in the institution's calendar
 * and a 24-hour time, both in its time zone: "2 Poush 2083, 14:05".
 */
export function formatDateTime(
  instant: string | Date,
  settings: DateSettings,
  style: DateStyle = "medium",
): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  if (Number.isNaN(date.getTime())) return String(instant);
  const parts = zonedParts(date, settings.timeZone);
  return `${formatDate(parts.date, settings.calendar, style)}, ${parts.time}`;
}

/** Today's date split up for the date leaf in the navigation. */
export type DateLeaf = {
  month: string;
  day: string;
  weekdayAndYear: string;
  /** The same date in the other calendar. */
  other: string;
};

/**
 * A Gregorian ISO date as the parts of a calendar leaf, in the institution's
 * calendar, with the other calendar's date for reference.
 */
export function dateLeaf(iso: string, calendar: Calendar): DateLeaf {
  const ad = utcMidnight(iso);
  const weekday = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    timeZone: "UTC",
  }).format(ad);
  if (calendar === "bs") {
    const bs = isoToBs(iso);
    return {
      month: formatBsDate(bs, "MMMM"),
      day: String(bs.day),
      weekdayAndYear: `${weekday} · ${bs.year}`,
      other: formatDate(iso, "ad", "medium"),
    };
  }
  return {
    month: new Intl.DateTimeFormat("en-GB", {
      month: "long",
      timeZone: "UTC",
    }).format(ad),
    day: String(ad.getUTCDate()),
    weekdayAndYear: `${weekday} · ${ad.getUTCFullYear()}`,
    other: `${formatDate(iso, "bs", "medium")} BS`,
  };
}

/** Whole days from one Gregorian ISO date to another (negative if before). */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (utcMidnight(to).getTime() - utcMidnight(from).getTime()) / DAY_MS,
  );
}
