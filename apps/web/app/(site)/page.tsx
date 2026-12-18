import { CalendarBlankIcon, MapPinIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { PHOTOS } from "@/content/site/photos";
import { findPage } from "@/content/site/pages";
import { SCHOOL } from "@/content/site/school";
import { dateLeaf, formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { getPublicInstitution } from "@/lib/institution";
import { cn } from "@/lib/utils";
import { schoolName } from "@/modules/auth/components/school-brand";
import { admissionStatus } from "@/modules/site/admission-status";
import { AdmissionLine } from "@/modules/site/components/admission-line";
import { ApplyButton } from "@/modules/site/components/apply-button";
import { AdmissionDates } from "@/modules/site/components/admission-dates";
import { CampusBento } from "@/modules/site/components/campus-bento";
import { CountUp } from "@/modules/site/components/count-up";
import { TextAction } from "@/modules/site/components/text-action";
import {
  ArrowLink,
  SiteBlock,
  SitePhoto,
} from "@/modules/site/components/blocks";
import { allNotices, upcomingEvents } from "@/modules/site/content";
import { getPublicRounds } from "@/modules/site/data";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: { absolute: schoolName(await getPublicInstitution()) },
    description: SCHOOL.intro,
  };
}

const h2 =
  "font-serif text-[30px] leading-tight tracking-[-0.01em] sm:text-[38px]";
const titleLink =
  "rounded-sm outline-none underline-offset-4 hover:text-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const bigButton = "h-11 px-5 text-[15px]";

/** A section's opening row: a short label on the left, the heading on the right. */
function SectionHead({
  label,
  title,
  id,
  link,
}: {
  label: string;
  title: string;
  id: string;
  link?: { href: string; label: string };
}) {
  return (
    <div className="site-reveal grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-12">
      <p className="pt-2 text-[15px] font-semibold">{label}</p>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h2 id={id} className={`${h2} max-w-[26ch] text-balance`}>
          {title}
        </h2>
        {link ? <ArrowLink href={link.href}>{link.label}</ArrowLink> : null}
      </div>
    </div>
  );
}

/** Big numbers with a line each, in a row. */
function Figures({
  items,
}: {
  items: readonly { value: string; label: string }[];
}) {
  return (
    <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="site-reveal flex flex-col-reverse gap-3 border-t border-border pt-5"
        >
          <dt className="max-w-[30ch] text-[15px] text-muted-foreground">
            {item.label}
          </dt>
          <dd className="font-serif text-[52px] leading-none tracking-[-0.02em] tabular-nums sm:text-[60px]">
            <CountUp value={item.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The school's front page. */
export default async function Home() {
  const [rounds, settings] = await Promise.all([
    getPublicRounds(),
    getDateSettings(),
  ]);
  const today = todayIso(settings.timeZone);
  const status = admissionStatus(rounds);
  const notices = allNotices()
    .filter((notice) => notice.category === "Notice")
    .slice(0, 4);
  const events = upcomingEvents(today).slice(0, 3);
  const { principal } = SCHOOL;
  // The FAQ page groups its questions; the home page shows a few from each
  // group (more about applying), under its own heading.
  const faqGroups = (findPage("/admissions/faq")?.blocks ?? []).flatMap(
    (block) => (block.kind === "faq" ? [block] : []),
  );
  const faqItems = faqGroups.flatMap((group, index) =>
    group.items.slice(0, index === 0 ? 3 : 1),
  );
  const [nextEvent] = events;
  const nextLeaf = nextEvent
    ? dateLeaf(nextEvent.eventDate ?? nextEvent.date, settings.calendar)
    : undefined;

  return (
    <>
      {/*
        Opening: one photo across the column with the statement in its sky.
        The admission status and the actions sit in a tile cut into the
        photo's bottom-left corner; the next event floats bottom-right.
      */}
      <section
        aria-labelledby="statement"
        className="site-wrap pt-4 pb-14 sm:pt-6 sm:pb-16"
      >
        <div className="relative rounded-[var(--site-notch)] pt-[340px] sm:pt-[380px] md:h-[clamp(540px,72vh,680px)] md:pt-0">
          <SitePhoto
            photo={SCHOOL.heroPhoto}
            priority
            className="absolute inset-0 rounded-[inherit]"
            sizes="(min-width: 1376px) 1280px, 100vw"
          />
          <div
            aria-hidden
            className="absolute inset-0 rounded-[inherit] bg-[linear-gradient(180deg,rgba(20,34,52,0.4)_0%,rgba(20,34,52,0)_48%)]"
          />
          <div className="absolute top-7 right-5 left-5 text-white sm:top-10 sm:left-10 lg:top-12 lg:left-12">
            <h1
              id="statement"
              className="site-rise max-w-[16ch] font-serif text-[38px] leading-[1.04] tracking-[-0.02em] text-balance sm:text-[50px] lg:text-[62px]"
            >
              {SCHOOL.statement}
            </h1>
            <ul className="site-rise mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-white/90 [animation-delay:120ms] sm:text-[15px]">
              {SCHOOL.heroFacts.map((fact, index) => (
                <li key={fact} className="flex items-center gap-3">
                  {index > 0 ? (
                    <span
                      aria-hidden
                      className="size-[3px] rounded-full bg-white/70"
                    />
                  ) : null}
                  {fact}
                </li>
              ))}
            </ul>
          </div>
          <div className="site-notch w-[calc(100%-24px)] space-y-4 pt-6 pr-5 md:absolute md:bottom-0 md:left-0 md:w-[560px] md:pt-7 md:pr-7">
            <AdmissionLine
              status={status}
              className="text-[15px] font-medium"
            />
            <p className="max-w-[46ch] text-[17px] leading-relaxed text-muted-foreground">
              {SCHOOL.heroLead}
            </p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <ApplyButton href="/admissions" magnetic className={bigButton}>
                Apply online
              </ApplyButton>
              <TextAction href="/admissions/visit" icon={CalendarBlankIcon}>
                Book a visit
              </TextAction>
            </div>
          </div>
          {nextEvent ? (
            <Link
              href={`/notices/${nextEvent.slug}`}
              className="absolute right-5 bottom-5 hidden w-[310px] grid-cols-[72px_minmax(0,1fr)] items-center gap-4 rounded-xl bg-background/95 p-3 outline-none transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:grid"
            >
              <time
                dateTime={nextEvent.eventDate}
                className="grid aspect-square place-content-center rounded-lg bg-hi-bg text-center leading-none text-hi-fg"
              >
                <span className="font-serif text-[26px] tabular-nums">
                  {nextLeaf?.day}
                </span>
                <span className="mt-1 text-[12px]">{nextLeaf?.month}</span>
              </time>
              <span className="min-w-0">
                <span className="block text-[13px] text-muted-foreground">
                  Coming up
                </span>
                <span className="mt-0.5 block font-serif text-[17px] leading-snug">
                  {nextEvent.title}
                </span>
                {nextEvent.time ? (
                  <span className="mt-1 block text-[14px] text-muted-foreground">
                    {nextEvent.time}
                  </span>
                ) : null}
              </span>
            </Link>
          ) : null}
        </div>
      </section>

      {/* Admissions as a dated list, with today marked on it. */}
      <section aria-labelledby="admissions" className="bg-tint">
        <div className="site-wrap py-16 lg:py-20">
          <SectionHead
            id="admissions"
            label="Admissions"
            title="From applying to the first day of school"
            link={{ href: "/admissions/how-to-apply", label: "How to apply" }}
          />
          <AdmissionDates
            items={SCHOOL.admissionDates}
            today={today}
            todayLabel={formatDate(today, "bs", "long")}
          />
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3">
            <ArrowLink href="/admissions/fees">Fees for each grade</ArrowLink>
            <ArrowLink href="/admissions/scholarships">Scholarships</ArrowLink>
            <ArrowLink href="/admissions/faq">Questions families ask</ArrowLink>
          </div>
        </div>
      </section>

      {/* Who we are, and what families can count on. */}
      <section aria-labelledby="who" className="site-wrap py-20 lg:py-24">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-12">
          <h2 id="who" className="site-reveal pt-2 text-[15px] font-semibold">
            Who we are
          </h2>
          <div>
            <p className="site-reveal max-w-[32ch] font-serif text-[28px] leading-snug sm:text-[34px]">
              Small classes, teachers who stay, and families who hear from us
              often.
            </p>
            <ul className="mt-10 grid gap-x-12 sm:grid-cols-2">
              {SCHOOL.promises.map((item) => (
                <li
                  key={item.title}
                  className="site-reveal border-t border-border py-5"
                >
                  <h3 className="text-[17px] font-semibold">{item.title}</h3>
                  <p className="mt-1 text-muted-foreground">{item.text}</p>
                </li>
              ))}
            </ul>
            <ArrowLink href="/about" className="mt-6">
              About the school
            </ArrowLink>
          </div>
        </div>
      </section>

      {/* The four stages. */}
      <section aria-labelledby="stages" className="border-t border-border">
        <div className="site-wrap py-20 lg:py-24">
          <SectionHead
            id="stages"
            label="Academics"
            title="From the first day of Grade 1 to the board exams"
            link={{ href: "/academics", label: "How we teach" }}
          />
          <ul className="mt-10 grid gap-y-12 sm:grid-cols-2 sm:gap-x-8 xl:-mx-6 xl:grid-cols-4 xl:gap-x-0 xl:divide-x xl:divide-border">
            {SCHOOL.stages.map((stage) => (
              <li key={stage.href} className="site-reveal xl:px-6">
                <Link
                  href={stage.href}
                  className="group block outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  <SitePhoto
                    photo={stage.photo}
                    className="aspect-[4/3] rounded-sm sm:aspect-[4/5]"
                    sizes="(min-width: 1280px) 300px, (min-width: 640px) 50vw, 100vw"
                  />
                  <p className="mt-5 text-[14px] text-muted-foreground">
                    {stage.grades}
                  </p>
                  <h3 className="mt-1 font-serif text-[24px] leading-tight transition-colors group-hover:text-link">
                    {stage.title}
                  </h3>
                  <p className="mt-2 text-[15px] text-muted-foreground">
                    {stage.text}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Results. */}
      <section aria-labelledby="results" className="border-t border-border">
        <div className="site-wrap py-20 lg:py-24">
          <SectionHead
            id="results"
            label="Results"
            title="How our students did in the 2082 board exams"
            link={{ href: "/academics/results", label: "Results by year" }}
          />
          <div className="mt-10 lg:ml-[calc(25%+0.75rem)]">
            <Figures items={SCHOOL.results} />
          </div>
        </div>
      </section>

      {/* The campus, as a bento. */}
      <section aria-labelledby="facilities" className="bg-tint">
        <div className="site-wrap py-20 lg:py-24">
          <SectionHead
            id="facilities"
            label="Campus"
            title="Labs, a library and room to play"
            link={{ href: "/about/facilities", label: "Our facilities" }}
          />
          <CampusBento />
        </div>
      </section>

      {/* Life at school. */}
      <section aria-labelledby="life">
        <div className="site-wrap py-20 lg:py-24">
          <SectionHead
            id="life"
            label="Student life"
            title="Friday clubs, house matches and the annual day"
            link={{ href: "/student-life", label: "Life at school" }}
          />
          <ul className="mt-10 grid gap-x-6 gap-y-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:grid-rows-2">
            {SCHOOL.life.map((item, index) => (
              <li
                key={item.href}
                className={cn("site-reveal", index === 0 && "md:row-span-2")}
              >
                <Link
                  href={item.href}
                  className="group flex h-full flex-col outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  <SitePhoto
                    photo={item.photo}
                    className={cn(
                      "rounded-sm",
                      index === 0
                        ? "aspect-[4/3] md:aspect-auto md:min-h-0 md:flex-1"
                        : "aspect-[16/9]",
                    )}
                    sizes={
                      index === 0
                        ? "(min-width: 768px) 760px, 100vw"
                        : "(min-width: 768px) 500px, 100vw"
                    }
                  />
                  <h3 className="mt-4 font-serif text-[24px] leading-tight transition-colors group-hover:text-link">
                    {item.title}
                  </h3>
                  <p className="mt-1 max-w-[52ch] text-muted-foreground">
                    {item.text}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* What families say. */}
      <section aria-labelledby="voices" className="border-t border-border">
        <div className="site-wrap py-20 lg:py-24">
          <SectionHead
            id="voices"
            label="Families"
            title="What parents and students tell us"
          />
          <ul className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {SCHOOL.voices.map((voice) => (
              <li key={voice.text} className="site-reveal">
                <figure className="flex h-full flex-col justify-between gap-6 border-t-2 border-primary pt-6">
                  <blockquote className="font-serif text-[20px] leading-snug">
                    “{voice.text}”
                  </blockquote>
                  <figcaption className="text-[14px] text-muted-foreground">
                    {voice.name}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Notices and what's coming up. */}
      <section aria-labelledby="news" className="bg-tint">
        <div className="site-wrap py-20 lg:py-24">
          <SectionHead
            id="news"
            label="News"
            title="Notices and what's coming up"
            link={{ href: "/notices", label: "All notices" }}
          />
          <div className="mt-10 grid gap-14 md:grid-cols-2 md:gap-12 lg:ml-[calc(25%+0.75rem)]">
            <div>
              <h3 className="text-[15px] font-semibold">Notices</h3>
              <ul className="mt-4 border-t border-border-strong">
                {notices.map((notice) => (
                  <li
                    key={notice.slug}
                    className="site-reveal border-b border-border-strong py-4"
                  >
                    <p className="flex flex-wrap gap-x-3 text-[14px] text-muted-foreground tabular-nums">
                      <time dateTime={notice.date}>
                        {formatDate(notice.date, settings.calendar, "long")}
                      </time>
                      {notice.important ? (
                        <span className="font-medium text-hi-fg">
                          Important
                        </span>
                      ) : null}
                    </p>
                    <Link
                      href={`/notices/${notice.slug}`}
                      className={`mt-1 inline-block text-[17px] font-medium ${titleLink}`}
                    >
                      {notice.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-[15px] font-semibold">Coming up</h3>
              {events.length > 0 ? (
                <ul className="mt-4 border-t border-border-strong">
                  {events.map((event) => {
                    const leaf = dateLeaf(
                      event.eventDate ?? event.date,
                      settings.calendar,
                    );
                    return (
                      <li
                        key={event.slug}
                        className="site-reveal grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 border-b border-border-strong py-4"
                      >
                        <time
                          dateTime={event.eventDate}
                          className="leading-none"
                        >
                          <span className="block font-serif text-[34px] tabular-nums">
                            {leaf.day}
                          </span>
                          <span className="mt-1 block text-[13px] text-muted-foreground">
                            {leaf.month}
                          </span>
                        </time>
                        <div className="min-w-0">
                          <Link
                            href={`/notices/${event.slug}`}
                            className={`text-[17px] font-medium ${titleLink}`}
                          >
                            {event.title}
                          </Link>
                          <p className="mt-1 text-[14px] text-muted-foreground">
                            {[event.time, event.place]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 border-t border-border-strong pt-4 text-muted-foreground">
                  Nothing is planned for the next few weeks.
                </p>
              )}
              <ArrowLink href="/calendar" className="mt-6">
                School calendar
              </ArrowLink>
            </div>
          </div>
        </div>
      </section>

      {/* From the principal. */}
      <section aria-labelledby="principal">
        <div className="site-wrap grid gap-8 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-12 lg:py-24">
          <h2 id="principal" className="pt-2 text-[15px] font-semibold">
            From the principal
          </h2>
          <figure className="site-reveal space-y-8">
            <blockquote className="max-w-[32ch] font-serif text-[28px] leading-snug tracking-[-0.01em] sm:text-[36px]">
              “{principal.quote}”
            </blockquote>
            <figcaption className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <span>
                <span className="block font-semibold">{principal.name}</span>
                <span className="block text-[15px] text-muted-foreground">
                  {principal.role} since {principal.since}
                </span>
              </span>
              <ArrowLink href="/about/principal">Read her message</ArrowLink>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Questions families ask. */}
      {faqItems.length > 0 ? (
        <section aria-labelledby="questions" className="border-t border-border">
          <div className="site-wrap grid gap-8 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-12 lg:py-24">
            <h2 id="questions" className={h2}>
              Questions families ask
            </h2>
            <div className="space-y-6">
              <SiteBlock block={{ kind: "faq", items: faqItems }} />
              <ArrowLink href="/admissions/faq">All questions</ArrowLink>
            </div>
          </div>
        </section>
      ) : null}

      {/* Visit. */}
      <section aria-labelledby="visit" className="site-wrap pb-20 lg:pb-24">
        <div className="site-reveal grid overflow-hidden rounded-sm bg-tint lg:grid-cols-2">
          <SitePhoto
            photo={PHOTOS.terraces}
            className="aspect-[16/10] lg:aspect-auto lg:min-h-[440px]"
            sizes="(min-width: 1024px) 640px, 100vw"
          />
          <div className="flex flex-col justify-center gap-6 p-8 sm:p-12">
            <h2 id="visit" className={h2}>
              Sit in on a lesson before you decide
            </h2>
            <p className="max-w-[46ch] text-[17px] text-muted-foreground">
              From Poush to Magh a tour leaves the main office every Friday at
              10:00, with no need to book. You watch part of a lesson, see the
              labs and the library, and meet the principal. It takes about an
              hour.
            </p>
            <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
              {SCHOOL.contact.officeHours.slice(0, 2).map((row) => (
                <div key={row.days} className="contents">
                  <dt className="text-muted-foreground">{row.days}</dt>
                  <dd>{row.hours}</dd>
                </div>
              ))}
              <dt className="text-muted-foreground">Admissions</dt>
              <dd className="tabular-nums">
                {SCHOOL.contact.offices[0]?.phone}
              </dd>
            </dl>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <ApplyButton href="/admissions/visit" className={bigButton}>
                Plan your visit
              </ApplyButton>
              <TextAction href="/contact" icon={MapPinIcon}>
                How to find us
              </TextAction>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
