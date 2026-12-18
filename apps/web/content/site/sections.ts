import type { Section } from "./types";

/**
 * The site's parts, in menu order. Each lists its pages; the first is the
 * part's overview. The pages' content is in ./pages; the addresses here that
 * aren't in that registry are pages with their own code (admissions,
 * notices, calendar, contact).
 */
export const SECTIONS: Section[] = [
  {
    title: "About",
    href: "/about",
    summary: "Who we are, how the school began and who runs it.",
    pages: [
      "/about",
      "/about/principal",
      "/about/history",
      "/about/mission",
      "/about/leadership",
      "/about/facilities",
    ],
  },
  {
    title: "Academics",
    href: "/academics",
    summary: "What each stage teaches, from Grade 1 to the board exams.",
    pages: [
      "/academics",
      "/academics/primary",
      "/academics/lower-secondary",
      "/academics/secondary",
      "/academics/plus-two",
      "/academics/assessment",
      "/academics/results",
    ],
  },
  {
    title: "Admissions",
    href: "/admissions",
    summary: "How to apply, what it costs and when to visit.",
    pages: [
      "/admissions",
      "/admissions/how-to-apply",
      "/admissions/fees",
      "/admissions/scholarships",
      "/admissions/visit",
      "/admissions/faq",
    ],
  },
  {
    title: "Student life",
    href: "/student-life",
    summary: "Clubs, sport, the arts, transport and the school day.",
    pages: [
      "/student-life",
      "/student-life/clubs",
      "/student-life/sports",
      "/student-life/arts",
      "/student-life/wellbeing",
      "/student-life/transport",
      "/student-life/uniform-and-meals",
    ],
  },
  {
    title: "News",
    href: "/notices",
    summary: "Notices, events and the school calendar.",
    pages: ["/notices", "/calendar"],
  },
  {
    title: "Contact",
    href: "/contact",
    summary: "Phone, email, office hours and how to find us.",
    pages: ["/contact"],
  },
];

/** Titles for pages with their own code, for menus and the side navigation. */
export const CODED_PAGE_TITLES: Record<string, string> = {
  "/admissions": "Overview",
  "/notices": "Notices and events",
  "/calendar": "Calendar",
  "/contact": "Contact",
};

/** The section a page belongs to, by its address. */
export function sectionFor(path: string): Section | undefined {
  return SECTIONS.find((section) => section.pages.includes(path));
}
