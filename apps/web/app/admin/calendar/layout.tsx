import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { AddYearButton } from "@/modules/admin/calendar/components/year-dialogs";
import {
  YearList,
  YearListSkeleton,
} from "@/modules/admin/calendar/components/year-list";

/**
 * The calendar's frame: the years in a column on the left and the chosen
 * year (or a prompt to choose one) in the pane beside it. On phones the
 * list sits above the pane. The list stays put while a year loads.
 */
export default function CalendarLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHeader
        title="Academic calendar"
        description="The school's years and their terms. The current year is the one the app shows by default."
        actions={<AddYearButton variant="outline" />}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-0">
        <aside
          aria-labelledby="years-heading"
          className="lg:border-r lg:border-border lg:pr-4"
        >
          <h2 id="years-heading" className="pb-2 text-[15px] font-semibold">
            Academic years
          </h2>
          <div>
            <SectionBoundary what="the academic years">
              <Suspense fallback={<YearListSkeleton />}>
                <YearList />
              </Suspense>
            </SectionBoundary>
          </div>
        </aside>
        <div className="min-w-0 lg:pl-6">{children}</div>
      </div>
    </>
  );
}
