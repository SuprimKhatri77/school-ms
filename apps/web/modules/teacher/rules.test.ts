import { expect, test } from "bun:test";
import { AssignmentBodySchema } from "@repo/types";
import {
  assignmentStatus,
  buildAssignmentInput,
  courseDescription,
  EMPTY_ASSIGNMENT_VALUES,
  handedInText,
  latePolicySentence,
  pointsText,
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

test("latePolicySentence", () => {
  expect(latePolicySentence("none", null, null)).toBe(
    "Not accepted after the due time",
  );
  expect(latePolicySentence("accept", null, null)).toBe(
    "Accepted and marked late",
  );
  expect(latePolicySentence("accept", null, "5 Poush 2083, 10:00")).toBe(
    "Accepted and marked late, until 5 Poush 2083, 10:00",
  );
  expect(latePolicySentence("penalty", 10, null)).toBe(
    "Accepted with 10% off the score",
  );
  expect(latePolicySentence("penalty", 10, "x")).toBe(
    "Accepted with 10% off the score, until x",
  );
});

test("pointsText, assignmentStatus and handedInText", () => {
  expect(pointsText(null)).toBe("Not scored");
  expect(pointsText(20)).toBe("20");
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
