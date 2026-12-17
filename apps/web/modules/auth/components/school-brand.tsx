import {
  BuildingsIcon,
  ChalkboardTeacherIcon,
  StudentIcon,
} from "@phosphor-icons/react/ssr";
import type { Institution } from "@repo/types";
import { dateLeaf, formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";

/**
 * Who signs in here and what they find: only what the app does today, so the
 * public pages never promise a feature that isn't there.
 */
export const AUDIENCES = [
  {
    icon: BuildingsIcon,
    title: "School office",
    text: "The school's details, the academic calendar and the people who use this system.",
  },
  {
    icon: ChalkboardTeacherIcon,
    title: "Teachers",
    text: "The courses you teach this year and the classes they belong to.",
  },
  {
    icon: StudentIcon,
    title: "Students",
    text: "Your class, section and courses for the current year.",
  },
] as const;

/** What the page calls the school until the institution is set up. */
export const FALLBACK_NAME = "School MS";

/** The school's name for display, with the fallback. */
export function schoolName(institution: Institution | null): string {
  return institution?.name || FALLBACK_NAME;
}

/** The school's mark: a teal square with the first letter of its name. */
export function SchoolMark({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
    >
      {name.trim().charAt(0).toUpperCase() || "S"}
    </span>
  );
}

/**
 * Today in the institution's calendar (Bikram Sambat unless set otherwise),
 * with the other calendar's date muted beside it and a small coral dot.
 */
export async function TodayDate({ className }: { className?: string }) {
  const settings = await getDateSettings();
  const iso = todayIso(settings.timeZone);
  const leaf = dateLeaf(iso, settings.calendar);

  return (
    <time
      dateTime={iso}
      className={`flex flex-wrap items-center gap-x-2 text-sm tabular-nums ${className ?? ""}`}
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-hi" />
      <span className="font-medium">{formatDate(iso, settings.calendar)}</span>
      <span className="text-muted-foreground">{leaf.other}</span>
    </time>
  );
}
