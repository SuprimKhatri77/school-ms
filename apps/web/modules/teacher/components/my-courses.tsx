import { ChalkboardTeacherIcon } from "@phosphor-icons/react/ssr";
import { getApiV1TeacherCourses } from "@repo/api-client/server";
import type { TeacherCourse } from "@repo/types";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiData } from "@/lib/api/server-data";

/** The signed-in teacher's courses, under the year they belong to. */
export async function MyCourses() {
  const client = await createServerApiClient();
  const courses = (await apiData(
    getApiV1TeacherCourses({ client, cache: "no-store" }),
  )) as TeacherCourse[];

  if (courses.length === 0) {
    return (
      <EmptyState icon={<ChalkboardTeacherIcon />} title="No courses yet">
        The school office assigns teachers to courses. Once you&apos;re on one,
        its class and students show up here.
      </EmptyState>
    );
  }

  // Without a current year the API sends every year's courses, newest first.
  const years = groupByYear(courses);

  return (
    <div className="space-y-10">
      {years.map(({ year, courses }) => (
        <YearCourses key={year.id} year={year} courses={courses} />
      ))}
    </div>
  );
}

function groupByYear(courses: TeacherCourse[]) {
  const years = new Map<
    string,
    { year: TeacherCourse["academic_year"]; courses: TeacherCourse[] }
  >();
  for (const course of courses) {
    const group = years.get(course.academic_year.id);
    if (group) group.courses.push(course);
    else
      years.set(course.academic_year.id, {
        year: course.academic_year,
        courses: [course],
      });
  }
  return [...years.values()];
}

function YearCourses({
  year,
  courses,
}: {
  year: TeacherCourse["academic_year"];
  courses: TeacherCourse[];
}) {
  // student_count is the section's; two courses in one class share students.
  const sections = new Map(
    courses.map((course) => [course.section.id, course.student_count]),
  );
  const totalStudents = [...sections.values()].reduce(
    (sum, count) => sum + count,
    0,
  );
  const headingId = `courses-${year.id}`;

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={headingId} className="text-lg font-semibold">
          {year.name}
        </h2>
        <p className="text-[13px] font-medium text-muted-foreground tabular">
          {courses.length} {courses.length === 1 ? "course" : "courses"} ·{" "}
          {totalStudents} {totalStudents === 1 ? "student" : "students"}
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => (
          <li
            key={course.id}
            className="relative flex flex-col gap-3 rounded-[22px] bg-background p-5 shadow-(--shadow-raised) transition-[translate,box-shadow] duration-300 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring hover:-translate-y-0.5 hover:shadow-[var(--shadow-raised),0_12px_28px_-12px_rgb(39_49_59/0.3)] motion-reduce:transition-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[13px] text-muted-foreground">
                  {course.subject.code}
                </p>
                <h3 className="text-base font-semibold">
                  {/* The link covers the whole card (after:inset-0). */}
                  <Link
                    href={`/teacher/courses/${course.id}`}
                    className="outline-none after:absolute after:inset-0 after:content-['']"
                  >
                    {course.subject.name}
                  </Link>
                </h3>
              </div>
              <span className="shrink-0 text-[13px] font-medium text-muted-foreground">
                {course.is_lead ? "Lead" : "Co-teacher"}
              </span>
            </div>
            <p className="text-[15px]">
              {course.level_name} {course.section.name}
              <span className="text-muted-foreground">
                {" "}
                · {course.program.name}
              </span>
            </p>
            <p className="mt-auto text-[13px] text-muted-foreground tabular">
              {course.student_count}{" "}
              {course.student_count === 1 ? "student" : "students"}
              {course.academic_term ? ` · ${course.academic_term.name}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MyCoursesSkeleton() {
  return (
    <LoadingRegion label="your courses" className="space-y-4">
      <div className="flex justify-between">
        <Skeleton className="h-6 w-32" />
        <SkeletonText className="w-36" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="space-y-3 rounded-[22px] bg-background p-5 shadow-(--shadow-raised)"
          >
            <SkeletonText className="h-3 w-14" />
            <Skeleton className="h-5 w-40" />
            <SkeletonText className="w-48" />
            <SkeletonText className="h-3 w-24" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
