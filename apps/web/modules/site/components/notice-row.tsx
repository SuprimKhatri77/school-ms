import Link from "next/link";
import type { Notice } from "@/content/site";
import { DateText } from "./date-text";

/**
 * One line in a list of notices: the date, the category as muted text, and
 * the title as a link. A coral dot marks an event that is still to come.
 */
export function NoticeRow({
  notice,
  upcoming,
  compact,
}: {
  notice: Notice;
  upcoming: boolean;
  compact?: boolean;
}) {
  return (
    <li className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[minmax(0,15rem)_5rem_minmax(0,1fr)]">
      <span className="text-[12.5px] sm:text-sm">
        <DateText iso={notice.date} plain={compact} />
      </span>
      <span className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground sm:text-sm">
        {upcoming ? (
          <span aria-hidden className="size-1.5 rounded-full bg-hi" />
        ) : null}
        {notice.category}
        {upcoming ? <span className="sr-only"> (upcoming)</span> : null}
      </span>
      <Link
        href={`/notices/${notice.slug}`}
        className="rounded-sm text-sm font-medium underline-offset-4 outline-none hover:text-link hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {notice.title}
      </Link>
    </li>
  );
}
