import {
  ArrowLeftIcon,
  ChalkboardTeacherIcon,
} from "@phosphor-icons/react/ssr";
import type {
  Enrollment,
  EnrollmentStatus,
  SectionCourse,
  SectionDetail,
  Subject,
} from "@repo/types";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { formatDate, type DateSettings } from "@/lib/dates/dates";
import type { TeacherOption } from "../data";
import {
  AddCourseButton,
  CourseTeachersDialog,
  RemoveCourseButton,
} from "./course-dialogs";
import {
  EditEnrollmentButton,
  EnrollStudentButton,
} from "./enrollment-dialogs";
import { DeleteSectionButton, EditSectionButton } from "./section-actions";

/** Back to the list; a year keeps the list on the year this section is in. */
export function BackToSections({ yearId }: { yearId?: string }) {
  return (
    <Link
      href={yearId ? `/admin/sections?year=${yearId}` : "/admin/sections"}
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      Sections
    </Link>
  );
}

const STATUS_LABEL: Record<
  Exclude<EnrollmentStatus, "active">,
  { label: string; tone: "ok" | "neutral" | "warn" }
> = {
  completed: { label: "Completed", tone: "ok" },
  withdrawn: { label: "Withdrawn", tone: "warn" },
  transferred: { label: "Transferred", tone: "neutral" },
};

const credits = (hours: number) => `${hours} credit${hours === 1 ? "" : "s"}`;

/** A course's teachers in one line; the lead is marked only when it tells. */
function Teachers({ course }: { course: SectionCourse }) {
  if (course.teachers.length === 0) {
    return <span className="text-muted-foreground">No teacher yet</span>;
  }
  const markLead = course.teachers.length > 1;
  return (
    <>
      {course.teachers.map((teacher, index) => (
        <span key={teacher.id}>
          {index > 0 ? ", " : null}
          {teacher.name}
          {markLead && teacher.is_lead ? (
            <span className="text-muted-foreground"> (lead)</span>
          ) : null}
        </span>
      ))}
    </>
  );
}

/**
 * One section as its own page: who teaches what (the courses) and who is in
 * it (the enrollments), under a header with the section's facts.
 */
export function SectionDetailView({
  section,
  enrollments,
  teachers,
  subjects,
  calendar,
}: {
  section: SectionDetail;
  enrollments: Enrollment[];
  /** Everyone with the teacher role, for the course teacher picker. */
  teachers: TeacherOption[];
  /** The active subjects, for adding a course. */
  subjects: Subject[];
  calendar: DateSettings["calendar"];
}) {
  const activeCount = enrollments.filter((e) => e.status === "active").length;
  const full =
    section.capacity !== undefined && activeCount >= section.capacity;
  const showEnded = enrollments.some((e) => e.ended_on);
  // Anyone listed here, ended or not: a student has one enrollment per
  // section, so an ended one is changed back to active instead.
  const enrolledIds = enrollments.map((e) => e.student_id);

  const facts = [
    { label: "Class teacher", value: section.class_teacher?.name ?? "None" },
    {
      label: "Students",
      value: String(activeCount),
      aside: section.capacity !== undefined ? `of ${section.capacity}` : null,
    },
    { label: "Courses", value: String(section.courses.length) },
  ];

  const enrollButton = (
    <EnrollStudentButton sectionId={section.id} enrolledIds={enrolledIds} />
  );

  return (
    <div className="flex flex-col gap-5">
      <BackToSections yearId={section.academic_year.id} />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {/* No page header above it, so this names the page. */}
          <h1 className="truncate text-[21px] leading-7 font-semibold tracking-[-0.01em]">
            {section.level.name} · {section.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {section.program.name} · {section.academic_year.name}
            {section.academic_term ? ` · ${section.academic_term.name}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <Hint label="Edit section">
            <EditSectionButton section={section} teachers={teachers} />
          </Hint>
          <Hint label="Delete section: hold, or press twice">
            <DeleteSectionButton section={section} />
          </Hint>
        </div>
      </header>

      <dl className="flex flex-wrap gap-x-7 gap-y-2">
        {facts.map((fact) => (
          <div key={fact.label} className="grid">
            <dt className="text-[12.5px] text-muted-foreground">
              {fact.label}
            </dt>
            <dd className="text-[15px] font-semibold tabular">
              {fact.value}
              {fact.aside ? (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  {fact.aside}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="courses-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="courses-heading" className="text-[15px] font-semibold">
            Courses
          </h3>
          {section.courses.length > 0 ? (
            <AddCourseButton
              sectionId={section.id}
              subjects={subjects}
              taken={section.courses.map((c) => c.subject.id)}
            />
          ) : null}
        </div>

        {section.courses.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">
              No courses yet. Add subjects to the level&apos;s curriculum under
              Programs, or add one here.
            </p>
            <AddCourseButton
              sectionId={section.id}
              subjects={subjects}
              taken={[]}
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {section.courses.map((course) => (
              <li
                key={course.id}
                // Phones: the teachers go on their own line under the subject.
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 py-2.5 text-sm sm:flex"
              >
                <div className="min-w-0 sm:w-64 sm:shrink-0">
                  <div className="flex items-baseline gap-2">
                    <span className="min-w-0 font-medium">
                      {course.subject.name}
                    </span>
                    <span className="shrink-0 font-mono text-[12.5px] text-muted-foreground">
                      {course.subject.code}
                    </span>
                  </div>
                  {course.subject.credit_hours ? (
                    <div className="text-[12.5px] text-muted-foreground tabular">
                      {credits(course.subject.credit_hours)}
                    </div>
                  ) : null}
                </div>
                <p className="col-span-1 row-start-2 min-w-0 sm:flex-1 sm:pt-px">
                  <Teachers course={course} />
                </p>
                <div className="col-start-2 row-span-2 row-start-1 flex shrink-0 gap-0.5">
                  <Hint label="Edit teachers">
                    <CourseTeachersDialog
                      course={course}
                      teachers={teachers}
                      trigger={
                        <Button
                          variant="ghost"
                          size="action"
                          aria-label={`Edit teachers of ${course.subject.name}`}
                        >
                          <ChalkboardTeacherIcon aria-hidden />
                        </Button>
                      }
                    />
                  </Hint>
                  <Hint label="Remove course: hold, or press twice">
                    <RemoveCourseButton course={course} />
                  </Hint>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="students-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="students-heading" className="text-[15px] font-semibold">
            Students
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            {full ? (
              <p className="text-[12.5px] text-muted-foreground">
                The section is full.
              </p>
            ) : null}
            {enrollments.length > 0 ? enrollButton : null}
          </div>
        </div>

        {enrollments.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">No students yet.</p>
            {enrollButton}
          </div>
        ) : (
          <div className="relative overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <caption className="sr-only">Students</caption>
              <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Roll
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Name
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Enrolled
                  </th>
                  {showEnded ? (
                    <th scope="col" className="h-9 px-3 font-medium">
                      Ended
                    </th>
                  ) : null}
                  <th scope="col" className="h-9 px-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map((enrollment) => (
                  <tr
                    key={enrollment.id}
                    className="h-[46px] border-t border-border"
                  >
                    <td className="px-3 whitespace-nowrap tabular-nums">
                      {enrollment.roll_number ?? (
                        <>
                          <span aria-hidden className="text-muted-foreground">
                            —
                          </span>
                          <span className="sr-only">none</span>
                        </>
                      )}
                    </td>
                    <th
                      scope="row"
                      className="px-3 py-1.5 text-left font-normal"
                    >
                      <div className="font-medium">
                        {enrollment.student_name}
                      </div>
                      <div className="text-[12.5px] text-muted-foreground">
                        {enrollment.student_email}
                      </div>
                    </th>
                    <td className="px-3">
                      {enrollment.status === "active" ? null : (
                        <Status tone={STATUS_LABEL[enrollment.status].tone}>
                          {STATUS_LABEL[enrollment.status].label}
                        </Status>
                      )}
                    </td>
                    <td className="px-3 whitespace-nowrap">
                      {formatDate(enrollment.enrolled_on, calendar, "medium")}
                    </td>
                    {showEnded ? (
                      <td className="px-3 whitespace-nowrap">
                        {enrollment.ended_on ? (
                          formatDate(enrollment.ended_on, calendar, "medium")
                        ) : (
                          <>
                            <span aria-hidden className="text-muted-foreground">
                              —
                            </span>
                            <span className="sr-only">none</span>
                          </>
                        )}
                      </td>
                    ) : null}
                    <td className="px-3">
                      <span className="flex justify-end">
                        <Hint label="Edit enrollment">
                          <EditEnrollmentButton enrollment={enrollment} />
                        </Hint>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/** The page's shape while a section loads: header, facts, rows. */
export function SectionDetailSkeleton() {
  return (
    <LoadingRegion label="the section" className="flex flex-col gap-5">
      <SkeletonText className="w-16" />
      <div className="flex justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-40" />
          <SkeletonText className="w-56" />
        </div>
        <Skeleton className="h-[34px] w-20" />
      </div>
      <div className="flex gap-7">
        {[0, 1, 2].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-12" />
            <SkeletonText className="h-4 w-20" />
          </div>
        ))}
      </div>
      <div className="divide-y divide-border">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-6 py-3">
            <SkeletonText className="w-40" />
            <SkeletonText className="w-48" />
          </div>
        ))}
      </div>
      <div className="divide-y divide-border">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-6 py-3">
            <SkeletonText className="w-12" />
            <SkeletonText className="w-56" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
