import type {
  AssignmentBody,
  CourseOverview,
  LatePolicy,
  TeacherAssignment,
} from "@repo/types";

export const MAX_ASSIGNMENT_FILES = 10;

/** What a new assignment is due at, until the teacher picks another time. */
export const DEFAULT_DUE_TIME = "23:59";

export const LATE_POLICY_CHOICES: { value: LatePolicy; label: string }[] = [
  { value: "none", label: "Don't accept late work" },
  { value: "accept", label: "Accept, marked late" },
  { value: "penalty", label: "Accept with a penalty" },
];

/** "Grade 5 A · Science · 2083[ · Term 1]": the course's class, program, year. */
export function courseDescription(
  course: Pick<
    CourseOverview,
    "level_name" | "section" | "program" | "academic_year" | "academic_term"
  >,
): string {
  const parts = [
    `${course.level_name} ${course.section.name}`,
    course.program.name,
    course.academic_year.name,
  ];
  if (course.academic_term) parts.push(course.academic_term.name);
  return parts.join(" · ");
}

export function assignmentStatus(publishedAt: string | null): {
  label: string;
  tone: "neutral" | "ok";
} {
  return publishedAt
    ? { label: "Published", tone: "ok" }
    : { label: "Draft", tone: "neutral" };
}

/** "Not scored" or the points, for the list and the details. */
export function pointsText(points: number | null): string {
  return points === null ? "Not scored" : `${points}`;
}

/**
 * The late-work rule as a sentence. `until` is the cutoff already shown as a
 * date and time (null for no cutoff).
 */
export function latePolicySentence(
  policy: LatePolicy,
  penaltyPercent: number | null,
  until: string | null,
): string {
  const end = until ? `, until ${until}` : "";
  switch (policy) {
    case "none":
      return "Not accepted after the due time";
    case "accept":
      return `Accepted and marked late${end}`;
    case "penalty":
      return `Accepted with ${penaltyPercent ?? 0}% off the score${end}`;
  }
}

/** Why an assignment can't be unpublished or deleted, or null if it can. */
export function lockedReason(
  assignment: Pick<TeacherAssignment, "has_submissions">,
  action: "unpublished" | "deleted",
): string | null {
  return assignment.has_submissions
    ? `Students have started work on it, so it can't be ${action}.`
    : null;
}

/** The form's values: everything is text, as typed. */
export type AssignmentValues = {
  title: string;
  instructions: string;
  dueOn: string;
  dueTime: string;
  points: string;
  latePolicy: LatePolicy;
  latePenalty: string;
  lateUntilOn: string;
  lateUntilTime: string;
};

export const EMPTY_ASSIGNMENT_VALUES: AssignmentValues = {
  title: "",
  instructions: "",
  dueOn: "",
  dueTime: DEFAULT_DUE_TIME,
  points: "",
  latePolicy: "none",
  latePenalty: "",
  lateUntilOn: "",
  lateUntilTime: "",
};

export function assignmentValues(
  assignment: TeacherAssignment,
): AssignmentValues {
  return {
    title: assignment.title,
    instructions: assignment.instructions,
    dueOn: assignment.due_on,
    dueTime: assignment.due_time,
    points: assignment.points === null ? "" : String(assignment.points),
    latePolicy: assignment.late_policy,
    latePenalty:
      assignment.late_penalty_percent === null
        ? ""
        : String(assignment.late_penalty_percent),
    lateUntilOn: assignment.late_until_on ?? "",
    lateUntilTime: assignment.late_until_time ?? "",
  };
}

/** An empty box is no value; anything else goes to the schema as a number. */
function parseNumber(value: string): number | undefined {
  const text = value.trim();
  return text === "" ? undefined : Number(text);
}

const orUndefined = (value: string) => value.trim() || undefined;

/**
 * The values as the API's body, before the schema checks them. Blank means
 * left out (the API clears it). Fields that don't apply to the late policy
 * are dropped, so a penalty typed and then switched away from isn't sent.
 */
export function buildAssignmentInput(
  values: AssignmentValues,
): Partial<Record<keyof AssignmentBody, unknown>> {
  const takesLate = values.latePolicy !== "none";
  return {
    title: values.title.trim(),
    instructions: orUndefined(values.instructions),
    due_on: values.dueOn,
    due_time: values.dueTime,
    points: parseNumber(values.points),
    late_policy: values.latePolicy,
    late_penalty_percent:
      values.latePolicy === "penalty"
        ? parseNumber(values.latePenalty)
        : undefined,
    late_until_on: takesLate ? orUndefined(values.lateUntilOn) : undefined,
    late_until_time: takesLate ? orUndefined(values.lateUntilTime) : undefined,
  };
}

/** The API's field name for each form value, to clear its message on edit. */
export const VALUE_FIELD: Record<keyof AssignmentValues, string> = {
  title: "title",
  instructions: "instructions",
  dueOn: "due_on",
  dueTime: "due_time",
  points: "points",
  latePolicy: "late_policy",
  latePenalty: "late_penalty_percent",
  lateUntilOn: "late_until_on",
  lateUntilTime: "late_until_time",
};

/** "3 of 28" for the list; null for a draft, which nobody can hand in. */
export function handedInText(
  submitted: number,
  students: number,
  published: boolean,
): string | null {
  return published ? `${submitted} of ${students}` : null;
}
