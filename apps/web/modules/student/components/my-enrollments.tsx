import { BackpackIcon } from "@phosphor-icons/react/ssr";
import { getApiV1StudentEnrollments } from "@repo/api-client/server";
import type { StudentEnrollment } from "@repo/types";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiData } from "@/lib/api/server-data";
import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";

const STATUS_LABELS: Record<StudentEnrollment["status"], string> = {
  active: "Current",
  completed: "Completed",
  withdrawn: "Withdrawn",
  transferred: "Transferred",
};

/**
 * The signed-in student's class this year with its subjects and teachers,
 * then the classes they were in before.
 */
export async function MyEnrollments() {
  const client = await createServerApiClient();
  const [enrollments, dates] = await Promise.all([
    apiData(
      getApiV1StudentEnrollments({ client, cache: "no-store" }),
    ) as Promise<StudentEnrollment[]>,
    getDateSettings(),
  ]);

  if (enrollments.length === 0) {
    return (
      <EmptyState icon={<BackpackIcon />} title="You're not in a class yet">
        The school office enrolls students in their section. Once you&apos;re in
        one, your subjects and teachers show up here.
      </EmptyState>
    );
  }

  const current = enrollments.find(
    (enrollment) =>
      enrollment.status === "active" && enrollment.academic_year.is_current,
  );
  const others = enrollments.filter((enrollment) => enrollment !== current);

  return (
    <>
      {current ? (
        <section
          aria-labelledby="current-class"
          className="border border-border bg-card"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border p-5 sm:p-6">
            <div className="space-y-1">
              <p className="text-[13px] font-medium text-muted-foreground">
                {current.academic_year.name}
                {current.academic_term
                  ? ` · ${current.academic_term.name}`
                  : ""}
              </p>
              <h2
                id="current-class"
                className="font-heading text-2xl font-semibold"
              >
                {current.level_name} {current.section.name}
              </h2>
              <p className="text-[15px] text-muted-foreground">
                {current.program.name}
              </p>
            </div>
            <dl className="flex gap-8 text-[15px]">
              {current.roll_number ? (
                <div>
                  <dt className="text-[13px] text-muted-foreground">
                    Roll number
                  </dt>
                  <dd className="font-semibold tabular">
                    {current.roll_number}
                  </dd>
                </div>
              ) : null}
              {current.class_teacher_name ? (
                <div>
                  <dt className="text-[13px] text-muted-foreground">
                    Class teacher
                  </dt>
                  <dd className="font-semibold">
                    {current.class_teacher_name}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
          {current.courses.length === 0 ? (
            <p className="p-5 text-[15px] text-muted-foreground sm:p-6">
              Your class has no subjects yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {current.courses.map((course) => {
                const teachers = [...course.teachers].sort(
                  (a, b) => Number(b.is_lead) - Number(a.is_lead),
                );
                return (
                  <li
                    key={course.id}
                    className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-6"
                  >
                    <span className="text-[15px] font-medium">
                      {course.subject.name}
                      <span className="ml-2 font-mono text-[13px] font-normal text-muted-foreground">
                        {course.subject.code}
                      </span>
                    </span>
                    <span className="text-[13px] text-muted-foreground">
                      {teachers.length > 0
                        ? teachers.map((teacher) => teacher.name).join(", ")
                        : "No teacher yet"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {others.length > 0 ? (
        <section aria-labelledby="past-classes" className="space-y-3">
          <h2 id="past-classes" className="text-lg font-semibold">
            {current ? "Earlier classes" : "Your classes"}
          </h2>
          <ul className="divide-y divide-border border border-border bg-card">
            {others.map((enrollment) => (
              <li
                key={enrollment.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3.5"
              >
                <span className="text-[15px] font-medium">
                  {enrollment.level_name} {enrollment.section.name}
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {enrollment.academic_year.name}
                  </span>
                </span>
                <span className="text-[13px] text-muted-foreground tabular">
                  {STATUS_LABELS[enrollment.status]}
                  {enrollment.ended_on
                    ? ` · ${formatDate(enrollment.ended_on, dates.calendar, "medium")}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export function MyEnrollmentsSkeleton() {
  return (
    <LoadingRegion label="your class">
      <div className="border border-border bg-card">
        <div className="space-y-2.5 border-b border-border p-5 sm:p-6">
          <SkeletonText className="h-3 w-32" />
          <Skeleton className="h-7 w-44" />
          <SkeletonText className="w-36" />
        </div>
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="flex justify-between border-b border-border px-5 py-4 last:border-b-0 sm:px-6"
          >
            <SkeletonText className="w-40" />
            <SkeletonText className="h-3 w-28" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
