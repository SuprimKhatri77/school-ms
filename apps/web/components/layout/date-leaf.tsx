import { dateLeaf, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";

/**
 * Today, set like a leaf of a wall calendar: the month, the day large, the
 * weekday and year, and the same day in the other calendar. Schools here run
 * on Bikram Sambat, so the institution's calendar leads.
 */
export async function DateLeaf() {
  const settings = await getDateSettings();
  const iso = todayIso(settings.timeZone);
  const leaf = dateLeaf(iso, settings.calendar);

  return (
    <time
      dateTime={iso}
      className="block border border-sidebar-border bg-sidebar-accent/40"
    >
      {/* The leaf's binding. */}
      <span aria-hidden className="block h-1 bg-crimson" />
      <span className="flex items-end gap-3 px-3 pt-2 pb-3">
        <span className="font-heading text-5xl leading-[0.85] font-semibold tabular">
          {leaf.day}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 pb-0.5">
          <span className="text-sm font-semibold">{leaf.month}</span>
          <span className="truncate text-xs text-sidebar-muted">
            {leaf.weekdayAndYear}
          </span>
        </span>
      </span>
      <span className="block border-t border-sidebar-border px-3 py-1.5 text-xs text-sidebar-muted">
        {leaf.other}
      </span>
    </time>
  );
}
