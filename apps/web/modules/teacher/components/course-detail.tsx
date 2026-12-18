import { ClipboardTextIcon, UsersIcon } from "@phosphor-icons/react/ssr";
import type {
  CourseOverview,
  CourseStudent,
  TeacherAssignmentSummary,
} from "@repo/types";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { formatDateTime, type DateSettings } from "@/lib/dates/dates";
import { assignmentStatus, courseDescription, handedInText } from "../rules";
import { pointsText } from "@/modules/assignments/rules";
import { NewAssignmentButton } from "./assignment-actions";
import { BackLink } from "@/components/layout/back-link";

const dash = (what: string) => (
  <>
    <span aria-hidden className="text-muted-foreground">
      —
    </span>
    <span className="sr-only">{what}</span>
  </>
);

/** A cell's name, shown beside the value on phones, where the header row is gone. */
const Mobile = ({ children }: { children: string }) => (
  <span className="text-muted-foreground md:hidden">{children} </span>
);

function AssignmentsTable({
  assignments,
  studentCount,
  settings,
}: {
  assignments: TeacherAssignmentSummary[];
  studentCount: number;
  settings: DateSettings;
}) {
  const head = "h-9 px-3 font-medium";
  const cell = "md:table-cell md:px-3 md:py-0";
  return (
    <div className="relative rounded-lg border border-border">
      <table className="block w-full border-collapse text-sm md:table">
        <caption className="sr-only">Assignments</caption>
        <thead className="sr-only bg-tint text-left text-[12.5px] font-medium text-muted-foreground md:not-sr-only md:table-header-group">
          <tr>
            <th scope="col" className={head}>
              Assignment
            </th>
            <th scope="col" className={head}>
              Status
            </th>
            <th scope="col" className={head}>
              Due
            </th>
            <th scope="col" className={`${head} text-right`}>
              Points
            </th>
            <th scope="col" className={`${head} text-right`}>
              Files
            </th>
            <th scope="col" className={`${head} text-right`}>
              Handed in
            </th>
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {assignments.map((assignment) => {
            const status = assignmentStatus(assignment.published_at);
            const handedIn = handedInText(
              assignment.submitted_count,
              studentCount,
              assignment.published_at !== null,
            );
            return (
              <tr
                key={assignment.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-3 py-2.5 first:border-t-0 md:table-row md:h-[46px] md:border-t md:p-0"
              >
                <th
                  scope="row"
                  className="basis-full text-left font-medium md:table-cell md:basis-auto md:px-3"
                >
                  <Link
                    href={`/teacher/assignments/${assignment.id}`}
                    className="[overflow-wrap:anywhere] hover:underline"
                  >
                    {assignment.title}
                  </Link>
                </th>
                <td className={cell}>
                  <Status tone={status.tone}>{status.label}</Status>
                </td>
                <td className={`${cell} md:whitespace-nowrap`}>
                  <Mobile>Due</Mobile>
                  <time dateTime={assignment.due_at}>
                    {formatDateTime(assignment.due_at, settings)}
                  </time>
                </td>
                <td className={`${cell} md:text-right tabular-nums`}>
                  <Mobile>Points</Mobile>
                  {assignment.points === null ? (
                    <span className="text-muted-foreground">
                      {pointsText(null)}
                    </span>
                  ) : (
                    pointsText(assignment.points)
                  )}
                </td>
                <td className={`${cell} md:text-right tabular-nums`}>
                  <Mobile>Files</Mobile>
                  {assignment.file_count}
                </td>
                <td className={`${cell} md:text-right tabular-nums`}>
                  <Mobile>Handed in</Mobile>
                  {handedIn ?? dash("Not published")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Roster({ students }: { students: CourseStudent[] }) {
  return (
    <div className="relative max-w-xl rounded-lg border border-border">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Students</caption>
        <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
          <tr>
            <th scope="col" className="h-9 w-24 px-3 font-medium">
              Roll
            </th>
            <th scope="col" className="h-9 px-3 font-medium">
              Name
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr
              key={student.enrollment_id}
              className="h-9 border-t border-border"
            >
              <td className="px-3 tabular-nums">
                {student.roll_number ?? dash("none")}
              </td>
              <td className="px-3 [overflow-wrap:anywhere]">{student.name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One course as its own page: its assignments and its roster. */
export function CourseDetailView({
  course,
  assignments,
  students,
  settings,
}: {
  course: CourseOverview;
  assignments: TeacherAssignmentSummary[];
  students: CourseStudent[];
  settings: DateSettings;
}) {
  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/teacher" label="My courses" />
      <PageHeader
        title={course.subject.name}
        description={
          <>
            <span className="font-mono text-[13px]">{course.subject.code}</span>
            {" · "}
            {courseDescription(course)}
          </>
        }
      />

      <section aria-labelledby="assignments-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="assignments-heading" className="text-[15px] font-semibold">
            Assignments
          </h2>
          {assignments.length > 0 ? (
            <NewAssignmentButton courseId={course.id} variant="outline" />
          ) : null}
        </div>
        {assignments.length === 0 ? (
          <EmptyState
            icon={<ClipboardTextIcon />}
            title="No assignments yet"
            action={<NewAssignmentButton courseId={course.id} />}
          >
            Students see an assignment once you publish it.
          </EmptyState>
        ) : (
          <AssignmentsTable
            assignments={assignments}
            studentCount={course.student_count}
            settings={settings}
          />
        )}
      </section>

      <section aria-labelledby="students-heading" className="space-y-3">
        <h2 id="students-heading" className="text-[15px] font-semibold">
          Students
        </h2>
        {students.length === 0 ? (
          <EmptyState icon={<UsersIcon />} title="No students yet">
            Students show up here once they&apos;re enrolled in the class.
          </EmptyState>
        ) : (
          <Roster students={students} />
        )}
      </section>
    </div>
  );
}

/** The page's shape while a course loads: trail, header, assignments, roster. */
export function CourseDetailSkeleton() {
  return (
    <LoadingRegion label="the course" className="flex flex-col gap-6">
      <SkeletonText className="w-40" />
      <PageHeaderSkeleton />
      <div className="space-y-3">
        <div className="flex justify-between gap-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-[34px] w-36" />
        </div>
        <Skeleton className="h-9 w-full rounded-lg" />
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-[46px] w-full rounded-lg" />
        ))}
      </div>
      <div className="space-y-3">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-32 w-full max-w-xl rounded-lg" />
      </div>
    </LoadingRegion>
  );
}
