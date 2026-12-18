import type { ReturnedGrade, StudentAssignmentSummary } from "@repo/types";
import { roundScore, scoreText } from "@/modules/assignments/rules";

export type AssignmentGroupKey = "todo" | "handed_in" | "returned" | "missed";

export const GROUP_LABELS: Record<AssignmentGroupKey, string> = {
  todo: "To do",
  handed_in: "Handed in",
  returned: "Returned",
  missed: "Missed",
};

const ORDER: AssignmentGroupKey[] = ["todo", "handed_in", "returned", "missed"];

type Grouped = Pick<StudentAssignmentSummary, "status" | "window">;

/** The group an assignment is listed under. */
export function groupOf(assignment: Grouped): AssignmentGroupKey {
  if (assignment.status === "submitted") return "handed_in";
  if (assignment.status === "returned") return "returned";
  return assignment.window === "closed" ? "missed" : "todo";
}

/**
 * The assignments by group, in the order they're shown, without the empty
 * groups. To do and Missed run soonest due first; handed in and returned run
 * newest due first.
 */
export function groupAssignments(assignments: StudentAssignmentSummary[]): {
  key: AssignmentGroupKey;
  label: string;
  items: StudentAssignmentSummary[];
}[] {
  const byDue = (a: StudentAssignmentSummary, b: StudentAssignmentSummary) =>
    Date.parse(a.due_at) - Date.parse(b.due_at);
  return ORDER.map((key) => {
    const items = assignments.filter((a) => groupOf(a) === key).sort(byDue);
    if (key === "handed_in" || key === "returned") items.reverse();
    return { key, label: GROUP_LABELS[key], items };
  }).filter((group) => group.items.length > 0);
}

/** The To do items, soonest due first. */
export function todoAssignments(
  assignments: StudentAssignmentSummary[],
): StudentAssignmentSummary[] {
  return assignments
    .filter((a) => groupOf(a) === "todo")
    .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
}

/** "10% off", or null when late work costs nothing. */
export function penaltyText(
  assignment: Pick<
    StudentAssignmentSummary,
    "late_policy" | "late_penalty_percent"
  >,
): string | null {
  return assignment.late_policy === "penalty" && assignment.late_penalty_percent
    ? `${assignment.late_penalty_percent}% off`
    : null;
}

/** The late window's sentence for the list: "Late — accepted until X, 10% off". */
export function lateText(
  assignment: Pick<
    StudentAssignmentSummary,
    "late_policy" | "late_penalty_percent"
  >,
  lateUntil: string | null,
): string {
  const penalty = penaltyText(assignment);
  return `Late — accepted${lateUntil ? ` until ${lateUntil}` : ""}${
    penalty ? `, ${penalty}` : ""
  }`;
}

/**
 * The warning above the answer while late work is still taken: "The due time
 * has passed. Late work is still taken until X, with 10% off the score."
 */
export function lateWarning(
  assignment: Pick<
    StudentAssignmentSummary,
    "late_policy" | "late_penalty_percent"
  >,
  lateUntil: string | null,
): string {
  const percent = penaltyText(assignment)
    ? `, with ${assignment.late_penalty_percent}% off the score`
    : "";
  return `The due time has passed. Late work is still taken${
    lateUntil ? ` until ${lateUntil}` : ""
  }${percent}.`;
}

/** "Not started", "Draft saved", "Handed in", "Returned". */
export function statusLabel(
  status: StudentAssignmentSummary["status"],
): string {
  switch (status) {
    case "none":
      return "Not started";
    case "draft":
      return "Draft saved";
    case "submitted":
      return "Handed in";
    case "returned":
      return "Returned";
  }
}

/**
 * Why handed-in work can't be taken back. Before the due time the only reason
 * is that the teacher has it; that isn't spelled out, since a grade isn't
 * hinted at before it's returned.
 */
export function unsubmitBlockedReason(
  window: StudentAssignmentSummary["window"],
): string {
  return window === "open"
    ? "It can't be taken back now."
    : "The due time has passed, so it can't be taken back.";
}

export const MAX_SUBMISSION_FILES = 5;

/**
 * The muted line under a returned score when a late penalty changed it:
 * "18 before the 10% late penalty". Null when nothing was taken off.
 */
export function beforePenaltyText(
  grade: Pick<ReturnedGrade, "score" | "final_score">,
  penaltyPercent: number | null,
): string | null {
  if (
    grade.score === null ||
    grade.final_score === null ||
    grade.score === grade.final_score
  ) {
    return null;
  }
  const penalty = penaltyPercent ? `${penaltyPercent}% late` : "late";
  return `${roundScore(grade.score)} before the ${penalty} penalty`;
}

/** What a returned row in the list says: the score, or "Returned" without one. */
export function returnedText(
  finalScore: number | null,
  points: number | null,
): string {
  return finalScore === null ? "Returned" : scoreText(finalScore, points);
}
