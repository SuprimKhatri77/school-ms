import { Odometer } from "@/components/ui/odometer";
import {
  Skeleton,
  SkeletonText,
  LoadingRegion,
} from "@/components/ui/skeleton";
import type { AdminOverview } from "../data";

/** The school's size at a glance, one strip of four counts. */
export function AdminStats({ overview }: { overview: AdminOverview }) {
  const yearName = overview.currentYear?.name;
  const stats = [
    {
      label: "Students",
      value: overview.studentCount,
      note: "with the student role",
    },
    {
      label: "Teachers",
      value: overview.teacherCount,
      note: "with the teacher role",
    },
    {
      label: "Sections",
      value: overview.sectionCount,
      note: yearName ? `in ${yearName}` : "no current year",
    },
    {
      label: "Subjects",
      value: overview.subjectCount,
      note: "in the catalogue",
    },
  ];

  return (
    <section aria-labelledby="stats-heading">
      <h2 id="stats-heading" className="sr-only">
        At a glance
      </h2>
      <dl className="grid grid-cols-2 border border-border bg-card lg:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={
              "flex flex-col gap-1 p-5 " +
              // Inner rules: a 2x2 grid on phones, one row from lg.
              (index % 2 === 1 ? "border-l border-border " : "") +
              (index >= 2 ? "border-t border-border lg:border-t-0 " : "") +
              (index === 2 ? "lg:border-l" : "")
            }
          >
            <dt className="text-[13px] font-medium text-muted-foreground">
              {stat.label}
            </dt>
            <dd className="font-heading text-4xl font-semibold tabular">
              <Odometer value={stat.value} />
            </dd>
            <dd className="text-[13px] text-muted-foreground">{stat.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AdminStatsSkeleton() {
  return (
    <LoadingRegion label="counts">
      <div className="grid grid-cols-2 border border-border bg-card lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={
              "flex flex-col gap-2.5 p-5 " +
              (index % 2 === 1 ? "border-l border-border " : "") +
              (index >= 2 ? "border-t border-border lg:border-t-0 " : "") +
              (index === 2 ? "lg:border-l" : "")
            }
          >
            <SkeletonText className="w-16" />
            <Skeleton className="h-9 w-20" />
            <SkeletonText className="h-3 w-28" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
