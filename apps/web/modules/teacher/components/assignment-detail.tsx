import type { TeacherAssignment } from "@repo/types";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Hint } from "@/components/ui/hint";
import { Status } from "@/components/ui/status";
import { formatDateTime, type DateSettings } from "@/lib/dates/dates";
import { latePolicySentence } from "@/modules/assignments/rules";
import { assignmentStatus } from "../rules";
import {
  DeleteAssignmentButton,
  EditAssignmentButton,
  PublishAssignmentButton,
} from "./assignment-actions";
import { AssignmentFiles } from "./assignment-files";
import { BackLink } from "@/components/layout/back-link";

/** One assignment as its own page: its details, instructions and files. */
export function AssignmentDetailView({
  assignment,
  courseName,
  settings,
}: {
  assignment: TeacherAssignment;
  courseName: string;
  settings: DateSettings;
}) {
  const status = assignmentStatus(assignment.published_at);
  const courseHref = `/teacher/courses/${assignment.course_id}`;

  const facts = [
    { label: "Due", value: formatDateTime(assignment.due_at, settings) },
    {
      label: "Points",
      value:
        assignment.points === null
          ? "Not scored, feedback only"
          : String(assignment.points),
    },
    {
      label: "Late work",
      value: latePolicySentence(
        assignment.late_policy,
        assignment.late_penalty_percent,
        assignment.late_until
          ? formatDateTime(assignment.late_until, settings)
          : null,
      ),
    },
    { label: "Created by", value: assignment.created_by_name ?? "Unknown" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BackLink href={courseHref} label={courseName} />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          {/* No page header above it, so this names the page. */}
          <h1 className="text-[21px] leading-7 font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">
            {assignment.title}
          </h1>
          <Status tone={status.tone}>{status.label}</Status>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <Hint label="Edit assignment">
            <EditAssignmentButton assignment={assignment} />
          </Hint>
          <DeleteAssignmentButton
            assignment={assignment}
            courseHref={courseHref}
          />
          <PublishAssignmentButton assignment={assignment} />
        </div>
      </header>
      {assignment.has_submissions ? (
        // The disabled buttons' hints don't show on touch or to keyboards.
        <p className="-mt-3 text-[13px] text-muted-foreground">
          {assignment.published_at
            ? "Students have started work on it, so it can't be unpublished or deleted."
            : "Students have started work on it, so it can't be deleted."}
        </p>
      ) : null}

      <dl className="flex flex-wrap gap-x-7 gap-y-2">
        {facts.map((fact) => (
          <div key={fact.label} className="grid">
            <dt className="text-[12.5px] text-muted-foreground">
              {fact.label}
            </dt>
            <dd className="text-[15px] font-semibold tabular">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="instructions-heading" className="space-y-2">
        <h2 id="instructions-heading" className="text-[15px] font-semibold">
          Instructions
        </h2>
        {assignment.instructions ? (
          <p className="max-w-prose text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
            {assignment.instructions}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">No instructions.</p>
        )}
      </section>

      <AssignmentFiles assignmentId={assignment.id} files={assignment.files} />

      <p className="text-[13px] text-muted-foreground">
        Students&apos; work will appear here once they hand it in.
      </p>
    </div>
  );
}

/** The page's shape while an assignment loads: trail, header, facts, text, files. */
export function AssignmentDetailSkeleton() {
  return (
    <LoadingRegion label="the assignment" className="flex flex-col gap-6">
      <SkeletonText className="w-64" />
      <div className="flex justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-56" />
          <SkeletonText className="w-16" />
        </div>
        <Skeleton className="h-[34px] w-36" />
      </div>
      <div className="flex flex-wrap gap-7">
        {[0, 1, 2, 3].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-16" />
            <SkeletonText className="h-4 w-28" />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <SkeletonText className="h-4 w-28" />
        <SkeletonText className="w-96" />
        <SkeletonText className="w-80" />
      </div>
      <div className="space-y-3">
        <SkeletonText className="h-4 w-16" />
        <Skeleton className="h-24 w-full max-w-3xl rounded-lg" />
      </div>
    </LoadingRegion>
  );
}
