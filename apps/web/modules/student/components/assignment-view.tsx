import type { StudentAssignment } from "@repo/types";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { formatDateTime, type DateSettings } from "@/lib/dates/dates";
import { latePolicySentence, pointsText } from "@/modules/assignments/rules";
import { BackLink } from "@/components/layout/back-link";
import { TeacherFiles } from "./assignment-files";
import { YourWork } from "./your-work";

/** One assignment as its student sees it: details, instructions, their work. */
export function StudentAssignmentView({
  assignment,
  settings,
}: {
  assignment: StudentAssignment;
  settings: DateSettings;
}) {
  const lateUntil = assignment.late_until
    ? formatDateTime(assignment.late_until, settings)
    : null;

  const facts = [
    { label: "Due", value: formatDateTime(assignment.due_at, settings) },
    { label: "Points", value: pointsText(assignment.points) },
    {
      label: "Late work",
      value: latePolicySentence(
        assignment.late_policy,
        assignment.late_penalty_percent,
        lateUntil,
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/student/assignments" label="Assignments" />

      <header className="min-w-0 space-y-1">
        {/* No page header above it, so this names the page. */}
        <h1 className="text-[21px] leading-7 font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">
          {assignment.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {assignment.course.subject.name}
        </p>
      </header>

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

      <TeacherFiles assignmentId={assignment.id} files={assignment.files} />

      <YourWork assignment={assignment} lateUntil={lateUntil} />
    </div>
  );
}

/** The page's shape while an assignment loads: trail, header, facts, text, work. */
export function StudentAssignmentSkeleton() {
  return (
    <LoadingRegion label="the assignment" className="flex flex-col gap-6">
      <SkeletonText className="w-32" />
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-56" />
        <SkeletonText className="w-24" />
      </div>
      <div className="flex flex-wrap gap-7">
        {[0, 1, 2].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-16" />
            <SkeletonText className="h-4 w-28" />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <SkeletonText className="h-4 w-28" />
        <SkeletonText className="w-96 max-w-full" />
        <SkeletonText className="w-80 max-w-full" />
      </div>
      <div className="space-y-3">
        <SkeletonText className="h-4 w-24" />
        <Skeleton className="h-28 w-full max-w-3xl rounded-lg" />
      </div>
    </LoadingRegion>
  );
}
