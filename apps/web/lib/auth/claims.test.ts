import { expect, test } from "bun:test";
import { impersonationFromAccessToken, userFromAccessToken } from "./claims";
import { testAccessToken } from "./test-tokens";

test("reads the user from a valid token", () => {
  expect(
    userFromAccessToken(testAccessToken({ roles: ["admin", "teacher"] })),
  ).toEqual({
    id: "01010101-0101-0101-0101-010101010101",
    name: "Ada Lovelace",
    email: "ada@example.com",
    roles: ["admin", "teacher"],
    image_url: undefined,
  });
});

test("an expired token has no user", () => {
  expect(userFromAccessToken(testAccessToken({ expiresIn: -60 }))).toBeNull();
});

test("a token without a session ID has no user, so the proxy refreshes it", () => {
  expect(userFromAccessToken(testAccessToken({ sid: undefined }))).toBeNull();
});

test("garbage has no user", () => {
  expect(userFromAccessToken("not-a-jwt")).toBeNull();
});

test("a token from before role lists has no user, so the proxy refreshes it", () => {
  const legacy = testAccessToken({ roles: undefined });
  expect(userFromAccessToken(legacy)).toBeNull();
});

test("an impersonation token names who is viewing and when it ends", () => {
  const token = testAccessToken({
    roles: ["student"],
    act: { sub: "admin-1", sid: "s-1", name: "Grace Hopper" },
  });
  const impersonation = impersonationFromAccessToken(token);
  expect(impersonation?.impersonatorName).toBe("Grace Hopper");
  expect(impersonation?.expiresAt).toBeGreaterThan(Date.now());
  // The page still renders as the viewed user.
  expect(userFromAccessToken(token)?.roles).toEqual(["student"]);
});

test("a normal or expired token carries no impersonation", () => {
  expect(impersonationFromAccessToken(testAccessToken())).toBeNull();
  expect(
    impersonationFromAccessToken(
      testAccessToken({ expiresIn: -60, act: { sub: "admin-1", name: "G" } }),
    ),
  ).toBeNull();
  expect(impersonationFromAccessToken("not-a-jwt")).toBeNull();
});
