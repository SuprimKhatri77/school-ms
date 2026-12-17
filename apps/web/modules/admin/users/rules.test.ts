import type { ImpersonationSession, UserRole } from "@repo/types";
import { expect, test } from "bun:test";
import {
  canHoldImpersonate,
  canImpersonate,
  impersonationOutcome,
  mayImpersonateTarget,
  ROLES,
} from "./rules";

// These mirror the API's constants/permissions.go and users/store.go; the
// cases follow its tests, so the screens never offer what the API refuses.

test("a superadmin can always impersonate; an admin needs the permission", () => {
  expect(canImpersonate(["superadmin"], [])).toBe(true);
  expect(canImpersonate(["admin"], [])).toBe(false);
  expect(canImpersonate(["admin"], ["impersonate"])).toBe(true);
  expect(canImpersonate(["teacher"], ["impersonate"])).toBe(false);
  expect(canImpersonate([], [])).toBe(false);
});

test("impersonation never reaches above the impersonator", () => {
  const cases: [UserRole[], UserRole[], boolean][] = [
    [["superadmin"], ["superadmin"], false],
    [["superadmin"], ["admin"], true],
    [["admin"], ["admin"], false],
    [["admin"], ["admin", "teacher"], false],
    [["admin"], ["teacher"], true],
    [["admin"], ["student"], true],
    [["admin"], [], true],
  ];
  for (const [actor, target, want] of cases) {
    expect(mayImpersonateTarget(actor, target)).toBe(want);
  }
});

test("only the admin role can hold impersonate", () => {
  expect(canHoldImpersonate(["admin"])).toBe(true);
  expect(canHoldImpersonate(["superadmin"])).toBe(false);
  expect(canHoldImpersonate(["teacher"])).toBe(false);
});

test("every role is listed once", () => {
  const roles = ROLES.map((entry) => entry.role);
  expect(new Set(roles).size).toBe(6);
});

test("an impersonation's outcome reads from its status and end reason", () => {
  const session = (
    status: ImpersonationSession["status"],
    end_reason?: ImpersonationSession["end_reason"],
  ) => ({ status, end_reason }) as ImpersonationSession;

  expect(impersonationOutcome(session("active")).label).toBe("Active");
  expect(impersonationOutcome(session("expired")).label).toBe("Ran out");
  expect(impersonationOutcome(session("ended", "stopped")).label).toBe(
    "Stopped",
  );
  expect(impersonationOutcome(session("ended", "replaced")).label).toBe(
    "Replaced by another",
  );
});
