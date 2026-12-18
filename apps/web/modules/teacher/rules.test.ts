import { expect, test } from "bun:test";
import { AssignmentBodySchema } from "@repo/types";
import {
  assignmentStatus,
  buildAssignmentInput,
  courseDescription,
  EMPTY_ASSIGNMENT_VALUES,
  handedInText,
  latePenaltyLine,
  neighbours,
  parseScore,
  workCounts,
  workCountsText,
  workStatus,
  type AssignmentValues,
} from "./rules";

const filled: AssignmentValues = {
  ...EMPTY_ASSIGNMENT_VALUES,
  title: "  Fractions  ",
  dueOn: "2026-12-30",
};

test("courseDescription joins class, program, year and the term if any", () => {
  const base = {
    level_name: "Grade 5",
    section: { id: "s", name: "A" },
    program: { id: "p", name: "Basic" },
    academic_year: { id: "y", name: "2083" },
  };
  expect(courseDescription({ ...base, academic_term: null })).toBe(
    "Grade 5 A · Basic · 2083",
  );
  expect(
    courseDescription({ ...base, academic_term: { id: "t", name: "Term 1" } }),
  ).toBe("Grade 5 A · Basic · 2083 · Term 1");
});

test("assignmentStatus and handedInText", () => {
  expect(assignmentStatus(null).label).toBe("Draft");
  expect(assignmentStatus("2026-12-01T00:00:00Z").label).toBe("Published");
  expect(handedInText(3, 28, true)).toBe("3 of 28");
  expect(handedInText(0, 28, false)).toBeNull();
});

test("buildAssignmentInput leaves blanks out and parses numbers", () => {
  const input = buildAssignmentInput(filled);
  expect(input.title).toBe("Fractions");
  expect(input.instructions).toBeUndefined();
  expect(input.points).toBeUndefined();
  expect(input.due_time).toBe("23:59");
  expect(AssignmentBodySchema.safeParse(input).success).toBe(true);

  const scored = buildAssignmentInput({ ...filled, points: " 20 " });
  expect(scored.points).toBe(20);
});

test("buildAssignmentInput drops fields the late policy doesn't use", () => {
  const input = buildAssignmentInput({
    ...filled,
    latePolicy: "none",
    latePenalty: "10",
    lateUntilOn: "2027-01-02",
    lateUntilTime: "10:00",
  });
  expect(input.late_penalty_percent).toBeUndefined();
  expect(input.late_until_on).toBeUndefined();
  expect(input.late_until_time).toBeUndefined();

  const accept = buildAssignmentInput({
    ...filled,
    latePolicy: "accept",
    latePenalty: "10",
    lateUntilOn: "2027-01-02",
    lateUntilTime: "10:00",
  });
  expect(accept.late_penalty_percent).toBeUndefined();
  expect(accept.late_until_on).toBe("2027-01-02");
});

test("a penalty without points or percent fails the schema by field", () => {
  const result = AssignmentBodySchema.safeParse(
    buildAssignmentInput({ ...filled, latePolicy: "penalty" }),
  );
  expect(result.success).toBe(false);
  const paths = result.error?.issues.map((issue) => issue.path[0]);
  expect(paths).toContain("late_penalty_percent");
  expect(paths).toContain("points");
});

const row = (
  id: string,
  status: "not_handed_in" | "handed_in" | "graded" | "returned",
  submitted = status !== "not_handed_in",
) =>
  ({
    student: { id, name: id, roll_number: null, enrolled: true },
    status,
    submitted_at: submitted ? "2026-12-01T10:00:00Z" : null,
    late: false,
    file_count: 0,
    score: null,
    final_score: null,
    returned_at: null,
  }) as const;

test("workCounts and workCountsText", () => {
  const work = [
    row("a", "returned"),
    row("b", "graded"),
    row("c", "handed_in"),
    row("d", "not_handed_in"),
  ];
  const counts = workCounts(work);
  expect(counts).toEqual({
    total: 4,
    handedIn: 3,
    graded: 2,
    returned: 1,
    toReturn: 1,
  });
  expect(workCountsText(counts)).toBe(
    "3 of 4 handed in · 1 to return · 1 returned",
  );
  expect(workCountsText(workCounts([row("a", "not_handed_in")]))).toBe(
    "0 of 1 handed in",
  );
});

test("workStatus", () => {
  expect(workStatus("graded")).toEqual({
    label: "Graded, not returned",
    tone: "warn",
  });
  expect(workStatus("returned").tone).toBe("ok");
  expect(workStatus("not_handed_in").tone).toBe("neutral");
});

test("latePenaltyLine only shows for late work under a penalty", () => {
  const penalty = { late_policy: "penalty", late_penalty_percent: 10 } as const;
  expect(latePenaltyLine({ late: true }, penalty, 18)).toBe(
    "Late: 10% off → 16.2",
  );
  expect(latePenaltyLine({ late: false }, penalty, 18)).toBeNull();
  expect(latePenaltyLine({ late: true }, penalty, undefined)).toBeNull();
  expect(latePenaltyLine({ late: true }, penalty, NaN)).toBeNull();
  expect(
    latePenaltyLine(
      { late: true },
      { late_policy: "accept", late_penalty_percent: null },
      18,
    ),
  ).toBeNull();
});

test("parseScore", () => {
  expect(parseScore("")).toBeUndefined();
  expect(parseScore(" 16.5 ")).toBe(16.5);
  expect(parseScore("16,5")).toBe(16.5);
  expect(parseScore("abc")).toBeNaN();
});

test("neighbours follow the list's order", () => {
  const work = [
    row("a", "handed_in"),
    row("b", "handed_in"),
    row("c", "handed_in"),
  ];
  expect(neighbours(work, "b").previous?.student.id).toBe("a");
  expect(neighbours(work, "b").next?.student.id).toBe("c");
  expect(neighbours(work, "a").previous).toBeNull();
  expect(neighbours(work, "c").next).toBeNull();
  expect(neighbours(work, "zzz")).toEqual({ previous: null, next: null });
});
