import type { Calendar } from "@repo/types";
import { formatBsDate } from "bikram-sambat-ts";
import { daysBetween, isoToBs } from "@/lib/dates/dates";

const DAY_MS = 86_400_000;

export type MonthSegment = {
  /** "Poush" (BS) or "Dec" (AD). */
  label: string;
  /** Fuller text for a tooltip: "Poush 2083 · 30 days". */
  title: string;
  /** Days of this month that fall within the span. */
  days: number;
  /** Whether today falls in this month. */
  now: boolean;
};

/**
 * The months a span of days passes through, in the institution's calendar,
 * with how many of the span's days each one holds. A year that starts
 * mid-month gets a short first column, so every column is as wide as its
 * days on the line. Dates are Gregorian ISO strings, as everywhere.
 */
export function monthSegments(
  startsOn: string,
  endsOn: string,
  today: string,
  calendar: Calendar,
): MonthSegment[] {
  const total = daysBetween(startsOn, endsOn) + 1;
  const first = Date.parse(`${startsOn}T00:00:00Z`);
  const adNames = new Intl.DateTimeFormat("en-GB", {
    month: "short",
    timeZone: "UTC",
  });
  const adLong = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const segments: (MonthSegment & { key: string })[] = [];
  for (let index = 0; index < total; index++) {
    const date = new Date(first + index * DAY_MS);
    const iso = date.toISOString().slice(0, 10);
    let key: string;
    let label: string;
    let longName: string;
    if (calendar === "bs") {
      const bs = isoToBs(iso);
      key = `${bs.year}-${bs.month}`;
      label = formatBsDate(bs, "MMMM");
      longName = `${label} ${bs.year}`;
    } else {
      key = iso.slice(0, 7);
      label = adNames.format(date);
      longName = adLong.format(date);
    }
    const last = segments.at(-1);
    if (last && last.key === key) {
      last.days += 1;
    } else {
      segments.push({ key, label, title: longName, days: 1, now: false });
    }
    if (iso === today && segments.length > 0) segments.at(-1)!.now = true;
  }
  return segments.map((segment) => ({
    label: segment.label,
    days: segment.days,
    now: segment.now,
    title: `${segment.title} · ${segment.days} day${segment.days === 1 ? "" : "s"} in this year`,
  }));
}
