import type {
  StudentWork,
  StudentWorkSummary,
  TeacherAssignment,
} from "@repo/types";
import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { BackLink } from "@/components/layout/back-link";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { formatDateTime, type DateSettings } from "@/lib/dates/dates";
import { neighbours, workStatus } from "../rules";
import { GradeForm } from "./grade-form";
import { StudentWorkFiles } from "./student-work-files";

function Neighbour({
  assignmentId,
  student,
  direction,
}: {
  assignmentId: string;
  student: StudentWorkSummary["student"] | null;
  direction: "previous" | "next";
}) {
  if (!student) return <span />;
  const Icon = direction === "previous" ? ArrowLeftIcon : ArrowRightIcon;
  return (
    <Link
      href={`/teacher/assignments/${assignmentId}/students/${student.id}`}
      className={`inline-flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground ${
        direction === "next" ? "justify-self-end text-right" : ""
      }`}
    >
      {direction === "previous" ? (
        <Icon aria-hidden className="size-3.5 shrink-0" />
      ) : null}
      <span className="[overflow-wrap:anywhere]">
        {direction === "previous" ? "Previous" : "Next"}: {student.name}
      </span>
      {direction === "next" ? (
        <Icon aria-hidden className="size-3.5 shrink-0" />
      ) : null}
    </Link>
  );
}

/** One student's work on an assignment: what they handed in, and the grade. */
export function StudentWorkDetailView({
  assignment,
  work,
  list,
  settings,
}: {
  assignment: TeacherAssignment;
  work: StudentWork;
  /** Everyone's work, in the list's order, for the previous and next links. */
  list: StudentWorkSummary[];
  settings: DateSettings;
}) {
  const status = workStatus(work.status);
  const { previous, next } = neighbours(list, work.student.id);
  const handedIn = work.submitted_at !== null;

  return (
    <div className="flex flex-col gap-6">
      <BackLink
        href={`/teacher/assignments/${assignment.id}`}
        label={assignment.title}
      />

      <header className="min-w-0 space-y-1">
        <h1 className="text-[21px] leading-7 font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">
          {work.student.name}
          {work.student.roll_number ? (
            <span className="ml-2 text-[15px] font-normal text-muted-foreground tabular">
              Roll {work.student.roll_number}
            </span>
          ) : null}
        </h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Status tone={status.tone}>{status.label}</Status>
          {!work.student.enrolled ? (
            <span className="text-[13px] text-muted-foreground">
              Left the class
            </span>
          ) : null}
        </p>
      </header>

      <section aria-labelledby="their-work-heading" className="space-y-3">
        <h2 id="their-work-heading" className="text-[15px] font-semibold">
          Their work
        </h2>
        {handedIn && work.submitted_at ? (
          <div className="space-y-4">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
              <span>
                Handed in{" "}
                <time dateTime={work.submitted_at}>
                  {formatDateTime(work.submitted_at, settings)}
                </time>
              </span>
              {work.late ? <Status tone="warn">Late</Status> : null}
            </p>
            {work.body ? (
              <p className="max-w-prose text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                {work.body}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                No written answer.
              </p>
            )}
            <StudentWorkFiles
              assignmentId={assignment.id}
              studentId={work.student.id}
              files={work.files}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Not handed in.</p>
        )}
      </section>

      <section aria-labelledby="grade-heading" className="space-y-3">
        <h2 id="grade-heading" className="text-[15px] font-semibold">
          Grade
        </h2>
        {work.can_grade ? (
          // Keyed on the saved grade, so the form starts again from it.
          <GradeForm
            key={`${work.graded_at ?? "new"}-${work.status}`}
            assignment={assignment}
            work={work}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            They can still hand this in. You can grade missing work once the
            time to hand it in is over.
          </p>
        )}
      </section>

      {previous || next ? (
        <nav
          aria-label="Other students"
          className="grid grid-cols-2 gap-4 border-t border-border pt-4"
        >
          <Neighbour
            assignmentId={assignment.id}
            student={previous?.student ?? null}
            direction="previous"
          />
          <Neighbour
            assignmentId={assignment.id}
            student={next?.student ?? null}
            direction="next"
          />
        </nav>
      ) : null}
    </div>
  );
}

/** The page's shape while a student's work loads. */
export function StudentWorkDetailSkeleton() {
  return (
    <LoadingRegion label="the student's work" className="flex flex-col gap-6">
      <SkeletonText className="w-48" />
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-56" />
        <SkeletonText className="w-24" />
      </div>
      <div className="space-y-2">
        <SkeletonText className="h-4 w-24" />
        <SkeletonText className="w-40" />
        <SkeletonText className="w-96 max-w-full" />
        <SkeletonText className="w-80 max-w-full" />
      </div>
      <div className="space-y-3">
        <SkeletonText className="h-4 w-16" />
        <Skeleton className="h-10 w-48 max-w-full" />
        <Skeleton className="h-20 w-full max-w-3xl" />
        <Skeleton className="h-8 w-28" />
      </div>
    </LoadingRegion>
  );
}
