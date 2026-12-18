import { cookies } from "next/headers";
import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { admissionStatus } from "../admission-status";
import { getPublicRounds } from "../data";
import { ArrowLink } from "./blocks";
import { STRIP_COOKIE } from "../strip";
import { NoticeStripClose } from "./notice-strip-close";

/**
 * Watermelon's announcement-1: a slim sand strip above the header for the one
 * thing families must know now, here where admissions stand (from the
 * admission rounds). Hidden when admissions are closed, and once dismissed
 * for this message: the cookie holds the message's key, so a new message
 * shows again.
 */
export async function NoticeStrip() {
  const [rounds, settings, jar] = await Promise.all([
    getPublicRounds(),
    getDateSettings(),
    cookies(),
  ]);
  const status = admissionStatus(rounds);
  if (status.state === "closed") return null;

  const date = (iso: string) => formatDate(iso, settings.calendar, "long");
  const key =
    status.state === "open"
      ? `open-${status.closesOn}`
      : `upcoming-${status.opensOn}`;
  if (jar.get(STRIP_COOKIE)?.value === key) return null;

  return (
    <div
      role="region"
      aria-label="Announcement"
      className="border-b border-hi bg-linear-to-r from-hi-bg to-background to-70%"
    >
      <div className="site-wrap flex items-center gap-3 py-2 text-[14px]">
        <span className="shrink-0 rounded-full bg-background px-2.5 py-px text-[11.5px] font-semibold text-hi-fg shadow-[inset_0_0_0_1px_var(--hi)]">
          {status.state === "open" ? "Open" : "Soon"}
        </span>
        <p className="min-w-0 flex-1 truncate sm:whitespace-normal">
          {status.state === "open"
            ? `Admissions are open. Apply by ${date(status.closesOn)}.`
            : `Admissions open on ${date(status.opensOn)}.`}
        </p>
        <ArrowLink
          href="/admissions"
          className="hidden shrink-0 sm:inline-flex"
        >
          {status.state === "open" ? "Apply" : "How to apply"}
        </ArrowLink>
        <NoticeStripClose stripKey={key} />
      </div>
    </div>
  );
}
