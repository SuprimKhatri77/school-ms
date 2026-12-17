import { dateLeaf, formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";

/**
 * A date in the institution's calendar with the other calendar muted beside
 * it, the way the dashboard shows dates. Set `plain` to leave the other
 * calendar out (tight spots like list rows on phones).
 */
export async function DateText({
  iso,
  plain,
  className,
}: {
  iso: string;
  plain?: boolean;
  className?: string;
}) {
  const settings = await getDateSettings();
  return (
    <time dateTime={iso} className={`tabular-nums ${className ?? ""}`}>
      {formatDate(iso, settings.calendar)}
      {plain ? null : (
        <span className="ml-2 text-muted-foreground">
          {dateLeaf(iso, settings.calendar).other}
        </span>
      )}
    </time>
  );
}
