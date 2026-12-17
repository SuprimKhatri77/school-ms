import { CalendarBlankIcon } from "@phosphor-icons/react/ssr";
import { EmptyState } from "@/components/states/empty-state";
import {
  Skeleton,
  SkeletonText,
  LoadingRegion,
} from "@/components/ui/skeleton";
import { formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import type { AdminOverview } from "../data";
import { yearProgress } from "../year-progress";

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * The current academic year as a line from its first day to its last, its
 * terms laid along it and today marked, with where that leaves the school.
 */
export async function CurrentYear({ overview }: { overview: AdminOverview }) {
  const year = overview.currentYear;
  if (!year) {
    return (
      <EmptyState icon={<CalendarBlankIcon />} title="No current academic year">
        {overview.yearCount > 0
          ? "Mark one of your academic years as current, and the app shows its sections, terms and dates by default."
          : "Add the academic year with its terms. Sections, enrollment and teaching all belong to a year."}
      </EmptyState>
    );
  }

  const dates = await getDateSettings();
  const today = todayIso(dates.timeZone);
  const progress = yearProgress(year, year.terms, today);
  const show = (iso: string) => formatDate(iso, dates.calendar, "medium");

  let status: string;
  if (progress.phase === "before") {
    status = `Starts in ${plural(progress.daysUntilStart, "day")}`;
  } else if (progress.phase === "after") {
    status = "This year has ended. Make the next one current.";
  } else if (progress.currentTerm) {
    status = `${progress.currentTerm.name}, ${plural(progress.currentTerm.daysLeft, "day")} left`;
  } else if (progress.nextTerm) {
    status = `Between terms. ${progress.nextTerm.name} starts in ${plural(progress.nextTerm.daysUntil, "day")}`;
  } else {
    status = `${plural(progress.daysLeftInYear, "day")} left in the year`;
  }

  return (
    <section
      aria-labelledby="year-heading"
      className="space-y-5 border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="year-heading" className="text-lg font-semibold">
          {year.name}
          <span className="font-normal text-muted-foreground">
            {" "}
            · current year
          </span>
        </h2>
        <p className="text-[15px] font-medium">{status}</p>
      </div>

      <div className="space-y-2">
        <div className="relative h-12 border border-border bg-muted">
          {progress.segments.map((segment) => (
            <div
              key={segment.id}
              className={cn(
                "absolute inset-y-0 flex items-center overflow-hidden border-x border-background px-2 text-[13px] font-medium whitespace-nowrap",
                segment.current
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground",
              )}
              style={{ left: `${segment.start}%`, width: `${segment.width}%` }}
              title={segment.name}
            >
              <span className="truncate">{segment.name}</span>
            </div>
          ))}
          {progress.phase === "during" ? (
            <div
              className="absolute -inset-y-1.5 w-0.5 -translate-x-1/2 bg-crimson"
              style={{ left: `${progress.today}%` }}
            >
              <span className="sr-only">Today</span>
            </div>
          ) : null}
        </div>
        <div className="flex justify-between text-[13px] text-muted-foreground tabular">
          <span>{show(year.starts_on)}</span>
          <span>{show(year.ends_on)}</span>
        </div>
      </div>

      {year.terms.length === 0 ? (
        <p className="text-[15px] text-muted-foreground">
          This year has no terms yet. Add them to show where the school is in
          the year.
        </p>
      ) : (
        <ol className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {[...year.terms]
            .sort((a, b) => a.starts_on.localeCompare(b.starts_on))
            .map((term) => (
              <li key={term.id} className="flex flex-col">
                <span className="text-[15px] font-medium">{term.name}</span>
                <span className="text-[13px] text-muted-foreground tabular">
                  {show(term.starts_on)} – {show(term.ends_on)}
                </span>
              </li>
            ))}
        </ol>
      )}
    </section>
  );
}

export function CurrentYearSkeleton() {
  return (
    <LoadingRegion label="the current year">
      <div className="space-y-5 border border-border bg-card p-5 sm:p-6">
        <div className="flex justify-between gap-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-5 w-36" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <div className="flex justify-between">
            <SkeletonText className="w-24" />
            <SkeletonText className="w-24" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="space-y-1.5">
              <SkeletonText className="w-20" />
              <SkeletonText className="h-3 w-40" />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
