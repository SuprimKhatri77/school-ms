import type { Page } from "../types";
import { ABOUT_PAGES } from "./about";
import { ACADEMICS_PAGES } from "./academics";
import { ADMISSIONS_PAGES } from "./admissions";
import { STUDENT_LIFE_PAGES } from "./student-life";

/** Every inner page by address. Pages with their own code aren't here. */
export const PAGES: Record<string, Page> = {
  ...ABOUT_PAGES,
  ...ACADEMICS_PAGES,
  ...ADMISSIONS_PAGES,
  ...STUDENT_LIFE_PAGES,
};

export function findPage(path: string): Page | undefined {
  return Object.hasOwn(PAGES, path) ? PAGES[path] : undefined;
}
