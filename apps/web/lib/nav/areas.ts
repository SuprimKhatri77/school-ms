import type { UserRole } from "@repo/types";
import {
  isAllowed,
  matchesRoute,
  ROLE_RULES,
  type RouteRule,
} from "@/lib/auth/routes";

/** Icons by name, so server components can pass them to the client nav. */
export type NavIcon =
  | "overview"
  | "institution"
  | "calendar"
  | "programs"
  | "subjects"
  | "sections"
  | "admissions"
  | "users"
  | "courses"
  | "assignments"
  | "account";

export type NavItem = {
  label: string;
  href: string;
  icon: NavIcon;
  /** A heading the navigation sets this item under; items without one lead. */
  group?: string;
  /**
   * Pages below other paths that belong to this item, for an area's home
   * item, which otherwise only matches its own path: a course page is under
   * My courses.
   */
  pages?: readonly string[];
};

/**
 * A part of the app for one role. Someone with several roles switches between
 * them; each area has its own navigation.
 */
export type Area = {
  key: "admin" | "teacher" | "student" | "account";
  label: string;
  href: string;
  rule: RouteRule;
  items: NavItem[];
};

/**
 * Every area and its pages. A page appears in the navigation once it's listed
 * here; protect its path in ROLE_RULES as well.
 */
export const AREAS: readonly Area[] = [
  {
    key: "admin",
    label: "Administration",
    href: "/admin",
    rule: ROLE_RULES["/admin"]!,
    items: [
      { label: "Overview", href: "/admin", icon: "overview" },
      {
        label: "School",
        href: "/admin/school",
        icon: "institution",
        group: "Setup",
      },
      {
        label: "Academic calendar",
        href: "/admin/calendar",
        icon: "calendar",
        group: "Setup",
      },
      {
        label: "Programs",
        href: "/admin/programs",
        icon: "programs",
        group: "Setup",
      },
      {
        label: "Subjects",
        href: "/admin/subjects",
        icon: "subjects",
        group: "Setup",
      },
      {
        label: "Sections",
        href: "/admin/sections",
        icon: "sections",
        group: "Classes",
      },
      {
        label: "Admissions",
        href: "/admin/admissions",
        icon: "admissions",
        group: "People",
      },
      { label: "Users", href: "/admin/users", icon: "users", group: "People" },
    ],
  },
  {
    key: "teacher",
    label: "Teaching",
    href: "/teacher",
    rule: ROLE_RULES["/teacher"]!,
    items: [
      {
        label: "My courses",
        href: "/teacher",
        icon: "courses",
        pages: ["/teacher/courses", "/teacher/assignments"],
      },
    ],
  },
  {
    key: "student",
    label: "My classes",
    href: "/student",
    rule: ROLE_RULES["/student"]!,
    items: [
      { label: "Overview", href: "/student", icon: "overview" },
      {
        label: "Assignments",
        href: "/student/assignments",
        icon: "assignments",
      },
    ],
  },
  {
    key: "account",
    label: "Account",
    href: "/dashboard",
    rule: "signed-in",
    items: [
      { label: "Account", href: "/dashboard", icon: "account" },
      { label: "Applications", href: "/apply", icon: "admissions" },
    ],
  },
];

/**
 * The areas a user can open. Everyone can open Account, but it's only listed
 * for users with no role-based area, so it doesn't crowd the switcher.
 */
export function areasForRoles(roles: readonly UserRole[]): Area[] {
  const areas = AREAS.filter(
    (area) => area.key !== "account" && isAllowed(roles, area.rule),
  );
  return areas.length > 0
    ? areas
    : AREAS.filter((area) => area.key === "account");
}

/**
 * Whether a nav item is the current page. An area's first item (its
 * overview) only matches exactly, so it isn't lit on every page below it,
 * apart from the pages it lists.
 */
export function isCurrentItem(
  pathname: string,
  item: NavItem,
  area: Area,
): boolean {
  if (item.pages?.some((page) => matchesRoute(pathname, page))) return true;
  return item.href === area.href
    ? pathname === item.href
    : matchesRoute(pathname, item.href);
}
