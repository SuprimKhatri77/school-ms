import { Status } from "@/components/ui/status";
import { CalendarBlankIcon } from "@phosphor-icons/react/ssr";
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
import { YearListLink } from "./year-list-link";

const terms = (count: number) =>
  count === 0 ? "No terms" : `${count} term${count === 1 ? "" : "s"}`;

/**
 * Every academic year, the latest first, in the column beside the calendar.
 * Each opens in the pane next to it; the current year carries a coral tag.
 */
export async function YearList() {
  const [years, dates] = await Promise.all([
    getAcademicYears(),
    getDateSettings(),
  ]);

  if (years.length === 0) {
    return (
      <div className="p-3">
        <EmptyState
          icon={<CalendarBlankIcon />}
          title="No academic years yet"
          action={<AddYearButton />}
        >
          Add the year the school is in now, with its first and last day. Its
          terms, sections and enrollment all hang off it.
        </EmptyState>
      </div>
    );
  }

  const show = (iso: string) => formatDate(iso, dates.calendar, "medium");

  return (
    <ul className="flex flex-col gap-0.5">
      {years.map((year) => (
        <li key={year.id}>
          <YearListLink yearId={year.id}>
            <span className="flex items-center gap-2 text-sm font-semibold">
              {year.name}
              {year.is_current ? <Status tone="now">Current</Status> : null}
            </span>
            <span className="text-[12.5px] text-muted-foreground tabular">
              {show(year.starts_on)} – {show(year.ends_on)}
            </span>
            <span className="text-[12.5px] text-muted-foreground">
              {terms(year.term_count)}
            </span>
          </YearListLink>
        </li>
      ))}
    </ul>
  );
}

/** The list's rows while the years load. */
export function YearListSkeleton() {
  return (
    <LoadingRegion label="the academic years">
      <div className="divide-y divide-border">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex flex-col gap-1.5 px-4 py-3">
            <Skeleton className="h-4 w-20" />
            <SkeletonText className="w-44" />
            <SkeletonText className="w-14" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
