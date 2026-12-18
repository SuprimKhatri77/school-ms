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

/** The crest's shapes, shared with app/icon.svg (the favicon). */
export const CREST = {
  shield:
    "M16 1.5 27.5 5v10.2c0 7.3-4.9 12.6-11.5 15.3C9.4 27.8 4.5 22.5 4.5 15.2V5Z",
  peaks: "M8.2 18.6 12.9 12l2.5 3.2 3.7-5.8 4.7 9.2Z",
  book: "M8.5 21.2c2.7-.9 5.2-.5 7.5 1v4.1c-2.3-1.5-4.8-1.9-7.5-1Zm15 0c-2.7-.9-5.2-.5-7.5 1v4.1c2.3-1.5 4.8-1.9 7.5-1Z",
} as const;

/**
 * The school's mark: its uploaded logo, or else the default crest, a peak
 * over an open book on a shield, in the page's own primary and highlight
 * colours.
 */
export function SchoolMark({
  logoUrl,
  className = "size-8",
}: {
  /** The school's name; shown beside the mark, which is decorative. */
  name: string;
  logoUrl?: string | null;
  className?: string;
}) {
  if (logoUrl) {
    return (
      // A Cloudinary URL of any size; next/image would need the host in
      // remotePatterns, and this is a small mark.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        aria-hidden
        className={`${className} shrink-0 object-contain`}
      />
    );
  }
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={`${className} shrink-0`}>
      <path d={CREST.shield} className="fill-primary" />
      <path d={CREST.peaks} fill="#fff" />
      <path d={CREST.book} className="fill-hi" />
    </svg>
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
