import { expect, test } from "bun:test";
import { isSitePath } from "./paths";

test("isSitePath knows the public pages", () => {
  for (const path of [
    "/",
    "/about",
    "/about/history",
    "/admissions/fees",
    "/notices/annual-day-2083",
    "/calendar",
    "/contact",
    "/student-life/clubs",
    "/credits",
  ]) {
    expect(isSitePath(path)).toBe(true);
  }
  for (const path of [
    "/admin",
    "/teacher/courses",
    "/student",
    "/auth/login",
    "/apply",
    "/dashboard",
  ]) {
    expect(isSitePath(path)).toBe(false);
  }
});
