import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { siteContent } from "@/content/site";
import { todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { DateText } from "@/modules/site/components/date-text";
import { findNotice, isUpcoming } from "@/modules/site/content";

type Props = { params: Promise<{ slug: string }> };

// Only the notices in the content file exist; any other address is a real
// 404 before the page starts streaming.
export const dynamicParams = false;

export function generateStaticParams() {
  return siteContent.notices.map((notice) => ({ slug: notice.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const notice = findNotice((await params).slug);
  return { title: notice?.title ?? "Notice" };
}

/** One notice or event in full. Unknown addresses are a 404. */
export default async function NoticePage({ params }: Props) {
  const notice = findNotice((await params).slug);
  if (!notice) notFound();
  const settings = await getDateSettings();
  const upcoming = isUpcoming(notice, todayIso(settings.timeZone));

  return (
    <article className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16">
      <div className="space-y-4">
        <Link
          href="/notices"
          className="inline-flex items-center gap-1.5 rounded-sm text-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeftIcon aria-hidden className="size-3.5" />
          All notices
        </Link>
        <header className="space-y-2 border-b border-border pb-6">
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            {upcoming ? (
              <span aria-hidden className="size-1.5 rounded-full bg-hi" />
            ) : null}
            {notice.category}
            {upcoming ? <span className="sr-only"> (upcoming)</span> : null}
          </p>
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em] sm:text-[32px]">
            {notice.title}
          </h1>
          <p className="text-sm">
            Posted <DateText iso={notice.date} />
          </p>
        </header>
        <div className="max-w-prose space-y-3">
          {notice.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </div>

      {notice.eventDate ? (
        <aside
          aria-label="Event details"
          className="self-start rounded-lg border border-border bg-tint p-5"
        >
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-[12.5px] text-muted-foreground">Date</dt>
              <dd>
                <DateText iso={notice.eventDate} />
              </dd>
            </div>
            {notice.time ? (
              <div>
                <dt className="text-[12.5px] text-muted-foreground">Time</dt>
                <dd className="tabular-nums">{notice.time}</dd>
              </div>
            ) : null}
            {notice.place ? (
              <div>
                <dt className="text-[12.5px] text-muted-foreground">Place</dt>
                <dd>{notice.place}</dd>
              </div>
            ) : null}
          </dl>
        </aside>
      ) : null}
    </article>
  );
}
