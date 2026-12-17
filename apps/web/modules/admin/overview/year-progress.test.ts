import { describe, expect, test } from "bun:test";
import { yearProgress } from "./year-progress";

// A 100-day year makes the percentages read as days.
const year = { starts_on: "2026-01-01", ends_on: "2026-04-10" };
const terms = [
  { id: "2", name: "Second", starts_on: "2026-03-01", ends_on: "2026-04-10" },
  { id: "1", name: "First", starts_on: "2026-01-01", ends_on: "2026-02-19" },
];

describe("yearProgress", () => {
  test("lays the terms out in date order as parts of the year", () => {
    const progress = yearProgress(year, terms, "2026-01-01");
    expect(progress.segments.map((s) => [s.name, s.start, s.width])).toEqual([
      ["First", 0, 50],
      ["Second", 59, 41],
    ]);
  });

  test("during a term: the term, and the days left in it counting today", () => {
    const progress = yearProgress(year, terms, "2026-02-19");
    expect(progress.phase).toBe("during");
    expect(progress.currentTerm).toEqual({ name: "First", daysLeft: 1 });
    expect(progress.nextTerm).toBeUndefined();
    expect(progress.segments.map((s) => s.current)).toEqual([true, false]);
    expect(progress.today).toBe(49.5);
  });

  test("between terms: the next one and how far away it is", () => {
    const progress = yearProgress(year, terms, "2026-02-25");
    expect(progress.currentTerm).toBeUndefined();
    expect(progress.nextTerm).toEqual({ name: "Second", daysUntil: 4 });
  });

  test("before the year: today sits at the start, the first term is next", () => {
    const progress = yearProgress(year, terms, "2025-12-25");
    expect(progress.phase).toBe("before");
    expect(progress.today).toBe(0);
    expect(progress.nextTerm).toEqual({ name: "First", daysUntil: 7 });
    expect(progress.daysUntilStart).toBe(7);
    expect(progress.daysLeftInYear).toBe(100);
  });

  test("after the year: today sits at the end, nothing is left", () => {
    const progress = yearProgress(year, terms, "2026-05-01");
    expect(progress.phase).toBe("after");
    expect(progress.today).toBe(100);
    expect(progress.daysLeftInYear).toBe(0);
    expect(progress.nextTerm).toBeUndefined();
  });

  test("a year without terms still has a line and today on it", () => {
    const progress = yearProgress(year, [], "2026-01-31");
    expect(progress.segments).toEqual([]);
    expect(progress.daysLeftInYear).toBe(70);
  });
});
