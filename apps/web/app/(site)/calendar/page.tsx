import type { Metadata } from "next";
import Link from "next/link";
import { dateLeaf, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import { InnerBody, PageHero } from "@/modules/site/components/inner-page";
import { allEvents, isUpcoming } from "@/modules/site/content";

export const metadata: Metadata = {
  title: "Calendar",
  description:
    "The school's events by month: meetings, exams, holidays and the annual day.",
};

/**
 * The school's events grouped by month of the school's calendar (Bikram
 * Sambat unless set otherwise), soonest first. Past events stay, muted.
 */
export default async function CalendarPage() {
  const settings = await getDateSettings();
  const today = todayIso(settings.timeZone);
  const months = new Map<string, ReturnType<typeof allEvents>>();
  for (const event of allEvents()) {
    const leaf = dateLeaf(event.eventDate!, settings.calendar);
    const key = `${leaf.month} ${leaf.weekdayAndYear.split(" · ")[1]}`;
    months.set(key, [...(months.get(key) ?? []), event]);
  }

  return (
    <>
      <PageHero
        title="Calendar"
        path="/calendar"
        lead="Meetings, exams, holidays and school events, month by month. Each one links to its notice."
      />
      <InnerBody path="/calendar">
        {months.size === 0 ? (
          <p className="text-muted-foreground">
            No events have been posted yet.
          </p>
        ) : (
          <div className="space-y-14">
            {[...months].map(([month, events]) => (
              <section key={month} aria-label={month} className="space-y-2">
                <h2 className="border-b border-hi pb-2 font-serif text-[26px] leading-tight">
                  {month}
                </h2>
                <ul className="divide-y divide-border">
                  {events.map((event) => {
                    const leaf = dateLeaf(event.eventDate!, settings.calendar);
                    const past = !isUpcoming(event, today);
                    return (
                      <li
                        key={event.slug}
                        className={cn(
                          "grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 py-4 md:grid-cols-[4.5rem_minmax(0,2fr)_minmax(0,1fr)]",
                          past && "text-muted-foreground",
                        )}
                      >
                        <time
                          dateTime={event.eventDate}
                          className="leading-none"
                        >
                          <span className="block font-serif text-[32px] tabular-nums">
                            {leaf.day}
                          </span>
                          <span className="mt-1 block text-[13px] text-muted-foreground">
                            {leaf.weekdayAndYear.split(" · ")[0]}
                          </span>
                        </time>
                        <div className="min-w-0">
                          <Link
                            href={`/notices/${event.slug}`}
                            className="rounded-sm text-[17px] font-medium underline-offset-4 outline-none hover:text-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {event.title}
                          </Link>
                          {past ? (
                            <span className="ml-2 text-[14px]">Held</span>
                          ) : null}
                        </div>
                        <p className="col-start-2 text-[14px] text-muted-foreground md:col-start-3">
                          {[event.time, event.place]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </InnerBody>
    </>
  );
}
