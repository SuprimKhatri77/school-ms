import { describe, expect, test } from "bun:test";
import { AREAS, isCurrentItem } from "./areas";

const area = (key: string) => AREAS.find((candidate) => candidate.key === key)!;

describe("isCurrentItem", () => {
  test("an area's home item matches only its own path", () => {
    const admin = area("admin");
    const overview = admin.items[0]!;
    expect(isCurrentItem("/admin", overview, admin)).toBe(true);
    expect(isCurrentItem("/admin/sections", overview, admin)).toBe(false);
  });

  test("and the pages it lists: course and assignment pages are under My courses", () => {
    const teacher = area("teacher");
    const courses = teacher.items[0]!;
    expect(isCurrentItem("/teacher", courses, teacher)).toBe(true);
    expect(isCurrentItem("/teacher/courses/abc", courses, teacher)).toBe(true);
    expect(isCurrentItem("/teacher/assignments/abc", courses, teacher)).toBe(
      true,
    );
    expect(isCurrentItem("/teacher/coursesx", courses, teacher)).toBe(false);
  });
});
