import { describe, expect, test } from "bun:test";
import {
  getRouteRule,
  homePathForRoles,
  isAllowed,
  isUnauthenticatedOnlyRoute,
  matchesRoute,
  safeNextPath,
} from "./routes";

describe("matchesRoute", () => {
  test("matches the route and its children", () => {
    expect(matchesRoute("/admin", "/admin")).toBe(true);
    expect(matchesRoute("/admin/users", "/admin")).toBe(true);
  });

  test("doesn't match a longer name with the same prefix", () => {
    expect(matchesRoute("/administrator", "/admin")).toBe(false);
  });
});

describe("isUnauthenticatedOnlyRoute", () => {
  test("auth pages are for logged-out users", () => {
    expect(isUnauthenticatedOnlyRoute("/auth/login")).toBe(true);
    expect(isUnauthenticatedOnlyRoute("/auth/register")).toBe(true);
  });

  test("email links stay open to logged-in users", () => {
    expect(isUnauthenticatedOnlyRoute("/auth/reset-password")).toBe(false);
    expect(isUnauthenticatedOnlyRoute("/auth/verify-email")).toBe(false);
  });

  test("other pages aren't auth pages", () => {
    expect(isUnauthenticatedOnlyRoute("/dashboard")).toBe(false);
    expect(isUnauthenticatedOnlyRoute("/authors")).toBe(false);
  });
});

describe("getRouteRule", () => {
  test("returns the rule for a protected page and its children", () => {
    expect(getRouteRule("/admin")).toEqual(["admin", "superadmin"]);
    expect(getRouteRule("/teacher/courses")).toEqual(["teacher"]);
    expect(getRouteRule("/dashboard/settings")).toBe("signed-in");
    expect(getRouteRule("/apply/123")).toBe("signed-in");
  });

  test("public pages have no rule", () => {
    expect(getRouteRule("/")).toBeUndefined();
    expect(getRouteRule("/auth/login")).toBeUndefined();
  });
});

describe("isAllowed", () => {
  test("any one matching role is enough", () => {
    expect(isAllowed(["student", "teacher"], ["teacher"])).toBe(true);
    expect(isAllowed(["superadmin"], ["admin", "superadmin"])).toBe(true);
  });

  test("no matching role is refused", () => {
    expect(isAllowed(["teacher"], ["admin", "superadmin"])).toBe(false);
    expect(isAllowed([], ["student"])).toBe(false);
  });

  test("signed-in pages allow users with no roles", () => {
    expect(isAllowed([], "signed-in")).toBe(true);
  });
});

describe("homePathForRoles", () => {
  test("goes to the most powerful area the user has", () => {
    expect(homePathForRoles(["teacher", "admin"])).toBe("/admin");
    expect(homePathForRoles(["superadmin"])).toBe("/admin");
    expect(homePathForRoles(["student", "teacher"])).toBe("/teacher");
    expect(homePathForRoles(["student"])).toBe("/student");
  });

  test("applicants go to their applications", () => {
    expect(homePathForRoles(["applicant"])).toBe("/apply");
    expect(homePathForRoles(["applicant", "guardian"])).toBe("/apply");
  });

  test("admin, teacher and student win over applicant", () => {
    expect(homePathForRoles(["applicant", "student"])).toBe("/student");
    expect(homePathForRoles(["applicant", "teacher"])).toBe("/teacher");
    expect(homePathForRoles(["applicant", "admin"])).toBe("/admin");
  });

  test("users without an area go to the dashboard", () => {
    expect(homePathForRoles([])).toBe("/dashboard");
    expect(homePathForRoles(["guardian"])).toBe("/dashboard");
  });
});

describe("safeNextPath", () => {
  test("keeps same-site paths with their query", () => {
    expect(safeNextPath("/teacher")).toBe("/teacher");
    expect(safeNextPath("/admin/users?page=2")).toBe("/admin/users?page=2");
  });

  test("refuses anything that leaves the site", () => {
    expect(safeNextPath("//evil.test")).toBe("/");
    expect(safeNextPath("https://evil.test")).toBe("/");
    expect(safeNextPath("/\\evil.test")).toBe("/");
    expect(safeNextPath("/\t/evil.test")).toBe("/");
    expect(safeNextPath("/\n/evil.test")).toBe("/");
    expect(safeNextPath("/\r/evil.test")).toBe("/");
    expect(safeNextPath("/%2F%2Fevil.test")).toBe("/%2F%2Fevil.test");
    expect(safeNextPath("")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
  });
});
