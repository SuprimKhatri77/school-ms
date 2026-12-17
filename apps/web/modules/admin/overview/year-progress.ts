import { daysBetween } from "@/lib/dates/dates";

type Span = { starts_on: string; ends_on: string };
type Term = Span & { id: string; name: string };

export type TermSegment = {
  id: string;
  name: string;
  /** Where the term starts and how much of the year it takes, in percent. */
  start: number;
  width: number;
  current: boolean;
};

export type YearProgress = {
  /** Where today falls against the year. */
  phase: "before" | "during" | "after";
  /** Today's place on the year, in percent, clamped to the year. */
  today: number;
  segments: TermSegment[];
  /** The term today is in, with the days left in it, counting today. */
  currentTerm?: { name: string; daysLeft: number };
  /** The next term to start, when today is between terms or before the year. */
  nextTerm?: { name: string; daysUntil: number };
  /** Days until the year's first day; 0 once it has started. */
  daysUntilStart: number;
  /** Days left in the year, counting today; 0 once it's over. */
  daysLeftInYear: number;
};

/**
 * Lays a year's terms out on a line from its first day to its last, and
 * finds today on it. Dates are inclusive: a term from the 1st to the 10th
 * covers ten days.
 */
export function yearProgress(
  year: Span,
  terms: readonly Term[],
  today: string,
): YearProgress {
  const total = daysBetween(year.starts_on, year.ends_on) + 1;
  const percent = (days: number) =>
    Math.min(100, Math.max(0, (days / total) * 100));

  const sinceStart = daysBetween(year.starts_on, today);
  const phase =
    sinceStart < 0 ? "before" : today > year.ends_on ? "after" : "during";

  const sorted = [...terms].sort((a, b) =>
    a.starts_on.localeCompare(b.starts_on),
  );
  const isCurrent = (term: Term) =>
    term.starts_on <= today && today <= term.ends_on;

  const segments = sorted.map((term) => ({
    id: term.id,
    name: term.name,
    start: percent(daysBetween(year.starts_on, term.starts_on)),
    width: percent(daysBetween(term.starts_on, term.ends_on) + 1),
    current: isCurrent(term),
  }));

  const current = sorted.find(isCurrent);
  const next = sorted.find((term) => term.starts_on > today);

  return {
    phase,
    // Today's marker sits in the middle of its day.
    today: percent(sinceStart + 0.5),
    segments,
    currentTerm: current && {
      name: current.name,
      daysLeft: daysBetween(today, current.ends_on) + 1,
    },
    nextTerm:
      !current && next
        ? { name: next.name, daysUntil: daysBetween(today, next.starts_on) }
        : undefined,
    daysUntilStart: Math.max(0, -sinceStart),
    daysLeftInYear:
      phase === "after"
        ? 0
        : daysBetween(
            phase === "before" ? year.starts_on : today,
            year.ends_on,
          ) + 1,
  };
}
