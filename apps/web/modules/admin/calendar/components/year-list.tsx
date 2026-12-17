import { CalendarBlankIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { getAcademicYears } from "../data";
import { AddYearButton } from "./year-dialogs";

const terms = (count: number) =>
  count === 0 ? "No terms" : `${count} term${count === 1 ? "" : "s"}`;

/** Every academic year, the latest first, each opening its own page. */
export async function YearList() {
  const [years, dates] = await Promise.all([
    getAcademicYears(),
    getDateSettings(),
  ]);

  if (years.length === 0) {
    return (
      <EmptyState
        icon={<CalendarBlankIcon />}
        title="No academic years yet"
        action={<AddYearButton />}
      >
        Add the year the school is in now, with its first and last day. Its
        terms, sections and enrollment all hang off it.
      </EmptyState>
    );
  }

  const show = (iso: string) => formatDate(iso, dates.calendar, "medium");

  return (
    <ul className="divide-y divide-border border border-border bg-card">
      {years.map((year) => (
        <li key={year.id}>
          <Link
            href={`/admin/calendar/${year.id}`}
            className="group flex items-center gap-4 px-5 py-4 outline-none hover:bg-accent focus-visible:bg-accent sm:px-6"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-6">
              <span className="flex items-center gap-2.5 sm:w-48 sm:shrink-0">
                <span className="text-[15px] font-semibold">{year.name}</span>
                {year.is_current ? (
                  <span className="border border-primary/30 bg-primary/8 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                    Current
                  </span>
                ) : null}
              </span>
              <span className="text-[13px] text-muted-foreground tabular sm:flex-1">
                {show(year.starts_on)} – {show(year.ends_on)}
              </span>
              <span className="text-[13px] text-muted-foreground">
                {terms(year.term_count)}
              </span>
            </span>
            <CaretRightIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function YearListSkeleton() {
  return (
    <LoadingRegion label="the academic years">
      <div className="divide-y divide-border border border-border bg-card">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6"
          >
            <Skeleton className="h-4 w-24 sm:w-48" />
            <SkeletonText className="w-56 sm:flex-1" />
            <SkeletonText className="w-16" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
