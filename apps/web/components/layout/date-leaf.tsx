import { dateLeaf, formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";

/**
 * Today for the foot of the navigation: the institution's calendar leads
 * (schools here run on Bikram Sambat) behind a coral dot, which marks "now",
 * with the same day in the other calendar muted underneath.
 */
export async function DateLeaf() {
  const settings = await getDateSettings();
  const iso = todayIso(settings.timeZone);
  const leaf = dateLeaf(iso, settings.calendar);

  return (
    <time dateTime={iso} className="grid gap-0.5 px-2">
      <span className="flex items-center gap-1.5 text-[13px] font-medium">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-hi" />
        <span className="tabular">
          {formatDate(iso, settings.calendar, "medium")}
        </span>
      </span>
      <span className="pl-3 text-[12.5px] text-sidebar-muted tabular">
        {leaf.other}
      </span>
    </time>
  );
}
