import { NotePencilIcon } from "@phosphor-icons/react/ssr";
import type { StudentAssignmentSummary } from "@repo/types";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { formatDateTime, type DateSettings } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { pointsLabel } from "@/modules/assignments/rules";
import { getStudentAssignments } from "../data";
import {
  groupAssignments,
  groupOf,
  lateText,
  returnedText,
  statusLabel,
} from "../rules";

/** The short line under a row: where the work stands. */
function StateLine({
  assignment,
  settings,
}: {
  assignment: StudentAssignmentSummary;
  settings: DateSettings;
}) {
  switch (groupOf(assignment)) {
    case "handed_in":
      return (
        <>
          <span>
            Handed in{" "}
            {assignment.submitted_at
              ? formatDateTime(assignment.submitted_at, settings)
              : ""}
          </span>
          {assignment.late ? <Status tone="warn">Late</Status> : null}
        </>
      );
    case "returned":
      return (
        <Status tone="ok" className="tabular">
          {assignment.final_score === null ? (
            "Returned"
          ) : (
            <>
              <span className="sr-only">Returned, score </span>
              {returnedText(assignment.final_score, assignment.points)}
            </>
          )}
        </Status>
      );
    case "missed":
      return (
        <Status tone="bad">
          {assignment.status === "draft"
            ? "Draft not handed in"
            : "Not handed in"}
        </Status>
      );
    case "todo":
      return assignment.window === "late" ? (
        <Status tone="warn">
          {lateText(
            assignment,
            assignment.late_until
              ? formatDateTime(assignment.late_until, settings)
              : null,
          )}
        </Status>
      ) : (
        <span>{statusLabel(assignment.status)}</span>
      );
  }
}

/** One assignment in a list: title, subject, due time, points and state. */
export function AssignmentRow({
  assignment,
  settings,
}: {
  assignment: StudentAssignmentSummary;
  settings: DateSettings;
}) {
  return (
    <li className="flex flex-col gap-1 px-4 py-3 sm:px-5">
      <Link
        href={`/student/assignments/${assignment.id}`}
        className="text-[15px] font-medium [overflow-wrap:anywhere] hover:underline"
      >
        {assignment.title}
      </Link>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
        <span>{assignment.course.subject.name}</span>
        <span>
          Due{" "}
          <time dateTime={assignment.due_at} className="tabular">
            {formatDateTime(assignment.due_at, settings)}
          </time>
        </span>
        <span className="tabular">{pointsLabel(assignment.points)}</span>
        <StateLine assignment={assignment} settings={settings} />
      </p>
    </li>
  );
}

/** The student's assignments by group: to do, handed in, returned, missed. */
export async function MyAssignments() {
  const [assignments, settings] = await Promise.all([
    getStudentAssignments(),
    getDateSettings(),
  ]);
  const groups = groupAssignments(assignments);

  if (groups.length === 0) {
    return (
      <EmptyState icon={<NotePencilIcon />} title="No assignments yet">
        No assignments yet. Your teachers&apos; work shows up here once they
        publish it.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`group-${group.key}`}
          className="space-y-2"
        >
          <h2 id={`group-${group.key}`} className="text-[15px] font-semibold">
            {group.label}{" "}
            <span className="font-normal text-muted-foreground tabular">
              {group.items.length}
            </span>
          </h2>
          <ul className="divide-y divide-border border border-border bg-card">
            {group.items.map((assignment) => (
              <AssignmentRow
                key={assignment.id}
                assignment={assignment}
                settings={settings}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function MyAssignmentsSkeleton() {
  return (
    <LoadingRegion label="your assignments" className="flex flex-col gap-6">
      {[3, 2].map((rows) => (
        <div key={rows} className="space-y-2">
          <Skeleton className="h-5 w-24" />
          <div className="divide-y divide-border border border-border bg-card">
            {Array.from({ length: rows }, (_, row) => (
              <div key={row} className="space-y-2 px-4 py-3 sm:px-5">
                <SkeletonText className="h-4 w-56" />
                <SkeletonText className="h-3 w-72 max-w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}
