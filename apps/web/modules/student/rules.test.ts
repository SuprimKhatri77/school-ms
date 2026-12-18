import { expect, test } from "bun:test";
import type { StudentAssignmentSummary } from "@repo/types";
import {
  beforePenaltyText,
  groupAssignments,
  groupOf,
  lateText,
  lateWarning,
  returnedText,
  statusLabel,
  todoAssignments,
  unsubmitBlockedReason,
} from "./rules";

const base: StudentAssignmentSummary = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "A",
  course: {
    id: "00000000-0000-4000-8000-000000000002",
    subject: { code: "SCI", name: "Science" },
  },
  due_at: "2026-12-20T10:00:00Z",
  points: null,
  late_policy: "none",
  late_penalty_percent: null,
  late_until: null,
  window: "open",
  status: "none",
  submitted_at: null,
  late: false,
  final_score: null,
};
const make = (over: Partial<StudentAssignmentSummary>) => ({
  ...base,
  ...over,
});

test("groupOf follows status, then window", () => {
  expect(groupOf(make({}))).toBe("todo");
  expect(groupOf(make({ status: "draft", window: "late" }))).toBe("todo");
  expect(groupOf(make({ window: "closed" }))).toBe("missed");
  expect(groupOf(make({ status: "draft", window: "closed" }))).toBe("missed");
  expect(groupOf(make({ status: "submitted", window: "closed" }))).toBe(
    "handed_in",
  );
  expect(groupOf(make({ status: "returned" }))).toBe("returned");
});

test("groupAssignments orders groups, sorts and hides empty ones", () => {
  const soon = make({ title: "soon", due_at: "2026-12-19T00:00:00Z" });
  const later = make({ title: "later", due_at: "2026-12-25T00:00:00Z" });
  const done1 = make({
    title: "d1",
    status: "submitted",
    due_at: "2026-12-01T00:00:00Z",
  });
  const done2 = make({
    title: "d2",
    status: "submitted",
    due_at: "2026-12-10T00:00:00Z",
  });
  const groups = groupAssignments([later, done1, soon, done2]);
  expect(groups.map((g) => g.key)).toEqual(["todo", "handed_in"]);
  expect(groups[0]!.items.map((a) => a.title)).toEqual(["soon", "later"]);
  expect(groups[1]!.items.map((a) => a.title)).toEqual(["d2", "d1"]);
  expect(groupAssignments([])).toEqual([]);
  expect(todoAssignments([later, done1, soon]).map((a) => a.title)).toEqual([
    "soon",
    "later",
  ]);
});

test("late texts", () => {
  expect(lateText(base, null)).toBe("Late — accepted");
  expect(lateText(base, "X")).toBe("Late — accepted until X");
  const penalty = { late_policy: "penalty", late_penalty_percent: 10 } as const;
  expect(lateText(penalty, "X")).toBe("Late — accepted until X, 10% off");
  expect(lateWarning(base, null)).toBe(
    "The due time has passed. Late work is still taken.",
  );
  expect(lateWarning(penalty, "X")).toBe(
    "The due time has passed. Late work is still taken until X, with 10% off the score.",
  );
});

test("statusLabel and unsubmitBlockedReason", () => {
  expect(statusLabel("none")).toBe("Not started");
  expect(statusLabel("draft")).toBe("Draft saved");
  expect(unsubmitBlockedReason("open")).toBe("It can't be taken back now.");
  expect(unsubmitBlockedReason("late")).toBe(
    "The due time has passed, so it can't be taken back.",
  );
});

test("beforePenaltyText names what a late penalty took off", () => {
  expect(beforePenaltyText({ score: 18, final_score: 16.2 }, 10)).toBe(
    "18 before the 10% late penalty",
  );
  expect(beforePenaltyText({ score: 18, final_score: 18 }, 10)).toBeNull();
  expect(beforePenaltyText({ score: null, final_score: null }, 10)).toBeNull();
});

test("returnedText shows the score once there is one", () => {
  expect(returnedText(16.2, 20)).toBe("16.2 / 20");
  expect(returnedText(null, null)).toBe("Returned");
});
