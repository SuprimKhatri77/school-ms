import type { ImpersonationSession, Permission, UserRole } from "@repo/types";

/**
 * The roles in the order the screens list them, with what each opens. Mirrors
 * the API's ValidRoles.
 */
export const ROLES: readonly {
  role: UserRole;
  label: string;
  detail: string;
}[] = [
  {
    role: "superadmin",
    label: "Superadmin",
    detail:
      "Everything an admin can do, plus making admins and allowing them to view as others.",
  },
  {
    role: "admin",
    label: "Admin",
    detail: "Runs the school: setup, classes, people and their roles.",
  },
  {
    role: "teacher",
    label: "Teacher",
    detail: "Can be a class teacher and teach courses.",
  },
  {
    role: "student",
    label: "Student",
    detail: "Can be enrolled in sections.",
  },
  {
    role: "guardian",
    label: "Guardian",
    detail: "A student's parent or carer.",
  },
  {
    role: "applicant",
    label: "Applicant",
    detail: "Applying for admission.",
  },
];

export function roleLabel(role: UserRole): string {
  return ROLES.find((entry) => entry.role === role)?.label ?? role;
}

/** Roles only a superadmin may grant or remove (the API's PrivilegedRoles). */
export const PRIVILEGED_ROLES: readonly UserRole[] = ["admin", "superadmin"];

/**
 * Whether someone may start viewing as others: a superadmin, or an admin
 * granted impersonate. Mirrors the API's CanImpersonate.
 */
export function canImpersonate(
  roles: readonly UserRole[],
  permissions: readonly Permission[],
): boolean {
  if (roles.includes("superadmin")) return true;
  return roles.includes("admin") && permissions.includes("impersonate");
}

/**
 * Whether someone holding actorRoles may view as a user holding targetRoles:
 * never a superadmin, and an admin only for a superadmin. Mirrors the API's
 * MayImpersonateTarget.
 */
export function mayImpersonateTarget(
  actorRoles: readonly UserRole[],
  targetRoles: readonly UserRole[],
): boolean {
  if (targetRoles.includes("superadmin")) return false;
  if (targetRoles.includes("admin")) return actorRoles.includes("superadmin");
  return true;
}

/**
 * Whether a user can be given impersonate: the API wants the admin role
 * itself, not superadmin (who can always impersonate anyway).
 */
export function canHoldImpersonate(roles: readonly UserRole[]): boolean {
  return roles.includes("admin");
}

/** How an impersonation went, in words, for the history tables. */
export function impersonationOutcome(session: ImpersonationSession): {
  tone: "now" | "neutral";
  label: string;
} {
  if (session.status === "active") return { tone: "now", label: "Active" };
  if (session.status === "expired")
    return { tone: "neutral", label: "Ran out" };
  switch (session.end_reason) {
    case "replaced":
      return { tone: "neutral", label: "Replaced by another" };
    case "permission_revoked":
      return { tone: "neutral", label: "Permission removed" };
    case "roles_changed":
      return { tone: "neutral", label: "Roles changed" };
    case "sessions_revoked":
      return { tone: "neutral", label: "Signed out" };
    default:
      return { tone: "neutral", label: "Stopped" };
  }
}
