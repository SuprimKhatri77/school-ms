import { ArrowLeftIcon, CalendarPlusIcon } from "@phosphor-icons/react/ssr";
import type { AcademicYearDetail } from "@repo/types";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { daysBetween, formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { yearProgress } from "../year-progress";
import {
  DeleteTermButton,
  DeleteYearButton,
  MakeCurrentButton,
} from "./year-actions";
import { AddTermButton, EditTermButton, EditYearButton } from "./year-dialogs";
import { YearTimeline } from "./year-timeline";

/** Days from the first to the last day, both counted. */
const length = (span: { starts_on: string; ends_on: string }) => {
  const days = daysBetween(span.starts_on, span.ends_on) + 1;
  return `${days} day${days === 1 ? "" : "s"}`;
};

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

/** One year: its dates, its terms on a line and in a list, and its actions. */
export async function YearDetail({ year }: { year: AcademicYearDetail }) {
  const dates = await getDateSettings();
  const show = (iso: string) => formatDate(iso, dates.calendar, "medium");
  const terms = [...year.terms].sort((a, b) =>
    a.starts_on.localeCompare(b.starts_on),
  );
  const progress = yearProgress(year, terms, todayIso(dates.timeZone));

  return (
    <>
      <div className="space-y-3">
        <BackToCalendar />
        <PageHeader
          title={year.name}
          description={
            <>
              {show(year.starts_on)} – {show(year.ends_on)} · {length(year)}
              {year.is_current ? (
                <span className="font-medium text-primary">
                  {" "}
                  · Current year
                </span>
              ) : null}
            </>
          }
          actions={
            <>
              {year.is_current ? null : <MakeCurrentButton year={year} />}
              <EditYearButton year={year} />
              <DeleteYearButton year={year} />
            </>
          }
        />
      </div>

      <section
        aria-labelledby="terms-heading"
        className="space-y-4 border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="terms-heading" className="text-lg font-semibold">
            Terms
          </h2>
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
              startLabel={show(year.starts_on)}
              endLabel={show(year.ends_on)}
            />
            <ul className="divide-y divide-border border-y border-border">
              {terms.map((term) => (
                <li
                  key={term.id}
                  className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3"
                >
                  <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-6">
                    <span className="block text-[15px] font-medium sm:w-44 sm:shrink-0">
                      {term.name}
                    </span>
                    <span className="block text-[13px] text-muted-foreground tabular">
                      {show(term.starts_on)} – {show(term.ends_on)} ·{" "}
                      {length(term)}
                    </span>
                  </span>
                  <span className="flex gap-1">
                    <EditTermButton year={year} term={term} />
                    <DeleteTermButton term={term} />
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

export function YearDetailSkeleton() {
  return (
    <LoadingRegion label="the academic year" className="space-y-8">
      <div className="space-y-3">
        <SkeletonText className="w-32" />
        <PageHeaderSkeleton />
      </div>
      <div className="space-y-4 border border-border bg-card p-5 sm:p-6">
        <div className="flex justify-between">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-9 w-28" />
        </div>
        <Skeleton className="h-12 w-full" />
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex gap-6 py-1.5">
            <SkeletonText className="w-28" />
            <SkeletonText className="w-56" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
