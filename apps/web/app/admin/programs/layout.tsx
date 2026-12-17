import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SectionBoundary } from "@/components/states/section-boundary";
import { AddProgramButton } from "@/modules/admin/programs/components/program-dialogs";
import {
  ProgramList,
  ProgramListSkeleton,
} from "@/modules/admin/programs/components/program-list";

/**
 * The programs' frame: the programs in a column on the left and the chosen
 * program (levels and curriculum) in the pane beside it. On phones the list
 * sits above the pane.
 */
export default function ProgramsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHeader
        title="Programs"
        description="What the school teaches, in levels such as Grade 1 to 10 or Semester 1 to 8."
        actions={<AddProgramButton variant="outline" />}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-0">
        <aside
          aria-labelledby="programs-heading"
          className="lg:border-r lg:border-border lg:pr-4"
        >
          <h2 id="programs-heading" className="pb-2 text-[15px] font-semibold">
            All programs
          </h2>
          <div>
            <SectionBoundary what="the programs">
              <Suspense fallback={<ProgramListSkeleton />}>
                <ProgramList />
              </Suspense>
            </SectionBoundary>
          </div>
        </aside>
        <div className="min-w-0 lg:pl-6">{children}</div>
      </div>
    </>
  );
}
