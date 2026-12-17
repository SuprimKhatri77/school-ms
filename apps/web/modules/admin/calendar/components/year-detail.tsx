import { Hint } from "@/components/ui/hint";
import { Status } from "@/components/ui/status";
import { ArrowLeftIcon, CalendarPlusIcon } from "@phosphor-icons/react/ssr";
import type { AcademicYearDetail } from "@repo/types";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { daysBetween, formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { monthSegments } from "../month-segments";
import { yearProgress } from "../year-progress";
import {
  DeleteTermButton,
  DeleteYearButton,
  MakeCurrentButton,
} from "./year-actions";
import { AddTermButton, EditTermButton, EditYearButton } from "./year-dialogs";
import { YearTimeline } from "./year-timeline";

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** Days from the first to the last day, both counted. */
const dayCount = (span: { starts_on: string; ends_on: string }) =>
  daysBetween(span.starts_on, span.ends_on) + 1;

export function BackToCalendar() {
  return (
    <Link
      href="/admin/calendar"
      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      Academic calendar
    </Link>
  );
}

/** Where today stands against the year, in a few words. */
function nowText(progress: ReturnType<typeof yearProgress>): string {
  if (progress.phase === "before") {
    return `Starts in ${plural(progress.daysUntilStart, "day")}`;
  }
  if (progress.phase === "after") return "Over";
  if (progress.currentTerm) {
    return `${progress.currentTerm.name}, ${plural(progress.currentTerm.daysLeft, "day")} left`;
  }
  if (progress.nextTerm) {
    return `${progress.nextTerm.name} in ${plural(progress.nextTerm.daysUntil, "day")}`;
  }
  return `${plural(progress.daysLeftInYear, "day")} left`;
}

/** A date in the school's calendar, with the other calendar's muted beside. */
function DateCell({
  iso,
  primary,
  other,
}: {
  iso: string;
  primary: "bs" | "ad";
  other: "bs" | "ad";
}) {
  return (
    <>
      {formatDate(iso, primary, "medium")}
      <span className="ml-1.5 text-[12.5px] text-muted-foreground">
        {formatDate(iso, other, "medium")}
        {other === "bs" ? " BS" : ""}
      </span>
    </>
  );
}

/**
 * One year in the pane beside the list: its name and actions, a strip of
 * facts, the month timeline with its terms, and the terms in a table.
 * Dates show in the school's calendar with the other one muted beside them.
 */
export async function YearDetail({ year }: { year: AcademicYearDetail }) {
  const dates = await getDateSettings();
  const primary = dates.calendar;
  const other = primary === "bs" ? "ad" : "bs";
  const show = (iso: string) => formatDate(iso, primary, "medium");
  const today = todayIso(dates.timeZone);
  const terms = [...year.terms].sort((a, b) =>
    a.starts_on.localeCompare(b.starts_on),
  );
  const progress = yearProgress(year, terms, today);
  const months = monthSegments(year.starts_on, year.ends_on, today, primary);

  const facts = [
    { label: "Starts", value: show(year.starts_on) },
    { label: "Ends", value: show(year.ends_on) },
    { label: "Length", value: plural(dayCount(year), "day") },
    { label: "Today", value: nowText(progress) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex min-w-0 items-center gap-2 text-lg leading-7 font-semibold tracking-[-0.01em]">
          <span className="truncate">{year.name}</span>
          {year.is_current ? (
            <Status tone="now" className="shrink-0">
              Current
            </Status>
          ) : null}
        </h2>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          {year.is_current ? null : <MakeCurrentButton year={year} />}
          <Hint label="Edit year">
            <EditYearButton year={year} />
          </Hint>
          <Hint label="Delete year: hold, or press twice">
            <DeleteYearButton year={year} />
          </Hint>
        </div>
      </header>

      <dl className="flex flex-wrap gap-x-7 gap-y-2">
        {facts.map((fact) => (
          <div key={fact.label} className="grid">
            <dt className="text-[12.5px] text-muted-foreground">
              {fact.label}
            </dt>
            <dd className="text-[15px] font-semibold tabular">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="terms-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="terms-heading" className="text-[15px] font-semibold">
            Terms
          </h3>
          {terms.length > 0 ? <AddTermButton year={year} /> : null}
        </div>

        {terms.length === 0 ? (
          <EmptyState
            icon={<CalendarPlusIcon />}
            title="No terms yet"
            action={<AddTermButton year={year} variant="default" />}
          >
            Split the year into terms if the school teaches, examines or
            promotes by term. A year without terms works too.
          </EmptyState>
        ) : (
          <>
            <YearTimeline
              progress={progress}
              months={months}
              startLabel={show(year.starts_on)}
              endLabel={show(year.ends_on)}
            />
            <div className="relative overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <caption className="sr-only">Terms of {year.name}</caption>
                <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                  <tr>
                    <th scope="col" className="h-9 px-3 font-medium">
                      Term
                    </th>
                    <th scope="col" className="h-9 px-3 font-medium">
                      Starts
                    </th>
                    <th scope="col" className="h-9 px-3 font-medium">
                      Ends
                    </th>
                    <th scope="col" className="h-9 px-3 text-right font-medium">
                      Days
                    </th>
                    <th scope="col" className="h-9 px-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="h-9 px-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {terms.map((term) => {
                    const live =
                      term.starts_on <= today && today <= term.ends_on;
                    const over = term.ends_on < today;
                    return (
                      <tr
                        key={term.id}
                        className="h-[38px] border-t border-border"
                      >
                        <th scope="row" className="px-3 text-left font-medium">
                          {term.name}
                        </th>
                        <td className="px-3 whitespace-nowrap tabular">
                          <DateCell
                            iso={term.starts_on}
                            primary={primary}
                            other={other}
                          />
                        </td>
                        <td className="px-3 whitespace-nowrap tabular">
                          <DateCell
                            iso={term.ends_on}
                            primary={primary}
                            other={other}
                          />
                        </td>
                        <td className="px-3 text-right tabular">
                          {dayCount(term)}
                        </td>
                        <td className="px-3">
                          <Status tone={live ? "ok" : "neutral"}>
                            {live
                              ? "In progress"
                              : over
                                ? "Finished"
                                : "Upcoming"}
                          </Status>
                        </td>
                        <td className="px-3">
                          <span className="flex justify-end gap-0.5">
                            <Hint label="Edit">
                              <EditTermButton year={year} term={term} />
                            </Hint>
                            <Hint label="Delete: hold, or press twice">
                              <DeleteTermButton term={term} />
                            </Hint>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/** The pane's shape while a year loads: header, facts, timeline, table rows. */
export function YearDetailSkeleton() {
  return (
    <LoadingRegion label="the academic year" className="flex flex-col gap-5">
      <div className="flex justify-between gap-3">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-[34px] w-40" />
      </div>
      <div className="flex gap-7">
        {[0, 1, 2, 3].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-12" />
            <SkeletonText className="h-4 w-24" />
          </div>
        ))}
      </div>
      <Skeleton className="h-[76px] w-full" />
      <div className="rounded-lg border border-border">
        <div className="h-9 rounded-t-lg bg-tint" />
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex h-[38px] items-center gap-6 border-t border-border px-3"
          >
            <SkeletonText className="w-24" />
            <SkeletonText className="w-40" />
            <SkeletonText className="w-40" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
