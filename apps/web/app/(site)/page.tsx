import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { siteContent } from "@/content/site";
import { todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { getPublicInstitution } from "@/lib/institution";
import { AUDIENCES, schoolName } from "@/modules/auth/components/school-brand";
import { DateText } from "@/modules/site/components/date-text";
import { NoticeRow } from "@/modules/site/components/notice-row";
import { allNotices, isUpcoming, upcomingEvents } from "@/modules/site/content";

export async function generateMetadata(): Promise<Metadata> {
  return { title: schoolName(await getPublicInstitution()) };
}

const linkClass =
  "rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";

/** The school's front page: who we are, what's new, what's coming up. */
export default async function Home() {
  const [institution, settings] = await Promise.all([
    getPublicInstitution(),
    getDateSettings(),
  ]);
  const name = schoolName(institution);
  const today = todayIso(settings.timeZone);
  const latest = allNotices().slice(0, 3);
  const events = upcomingEvents(today).slice(0, 3);

  return (
    <>
      <section
        aria-labelledby="school-name"
        className="grid gap-6 border-b border-border pb-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16"
      >
        <div>
          <h1
            id="school-name"
            className="text-[32px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[44px]"
          >
            {name}
          </h1>
          <p className="mt-3 text-lg">{siteContent.tagline}</p>
        </div>
        <div>
          <p className="max-w-prose text-muted-foreground">
            {siteContent.intro}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link className={buttonVariants()} href="/admissions">
              Admissions
            </Link>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/contact"
            >
              Contact the office
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="The school in numbers">
        <dl className="grid grid-cols-2 lg:grid-cols-4">
          {siteContent.highlights.map((item) => (
            <div
              key={item.label}
              className="border-l border-border px-4 py-1 first:border-l-0 first:pl-0 max-lg:nth-[odd]:border-l-0 max-lg:nth-[odd]:pl-0 max-lg:nth-[n+3]:mt-4"
            >
              <dd className="text-[22px] font-semibold tabular-nums">
                {item.value}
              </dd>
              <dt className="text-[12.5px] text-muted-foreground">
                {item.label}
              </dt>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16">
        <section aria-labelledby="latest-notices">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="latest-notices" className="text-[15px] font-semibold">
              Latest notices
            </h2>
            <Link href="/notices" className={`text-sm ${linkClass}`}>
              All notices
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-border border-y border-border">
            {latest.map((notice) => (
              <NoticeRow
                key={notice.slug}
                notice={notice}
                upcoming={isUpcoming(notice, today)}
                compact
              />
            ))}
          </ul>
        </section>

        <section aria-labelledby="upcoming-events">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="upcoming-events" className="text-[15px] font-semibold">
              Upcoming events
            </h2>
            <Link href="/notices?type=event" className={`text-sm ${linkClass}`}>
              All events
            </Link>
          </div>
          {events.length > 0 ? (
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {events.map((event) => (
                <li key={event.slug} className="py-3">
                  <p className="flex items-center gap-1.5 text-[12.5px]">
                    <span aria-hidden className="size-1.5 rounded-full bg-hi" />
                    <DateText iso={event.eventDate ?? event.date} />
                    {event.time ? (
                      <span className="text-muted-foreground">
                        {event.time}
                      </span>
                    ) : null}
                  </p>
                  <Link
                    href={`/notices/${event.slug}`}
                    className="mt-0.5 inline-block rounded-sm text-sm font-medium underline-offset-4 outline-none hover:text-link hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {event.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 border-y border-border py-3 text-sm text-muted-foreground">
              No events are planned right now.
            </p>
          )}
        </section>
      </div>

      <section
        aria-labelledby="about-teaser"
        className="grid gap-4 border-t border-border pt-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16"
      >
        <h2 id="about-teaser" className="text-[15px] font-semibold">
          About the school
        </h2>
        <div>
          <p className="max-w-prose">{siteContent.about.history[0]}</p>
          <p className="mt-3">
            <Link href="/about" className={`text-sm ${linkClass}`}>
              Read more about us
            </Link>
          </p>
        </div>
      </section>

      <section aria-labelledby="who-signs-in" className="space-y-3">
        <h2 id="who-signs-in" className="text-[15px] font-semibold">
          Who signs in here
        </h2>
        <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
          {AUDIENCES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <Icon
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-primary"
              />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
