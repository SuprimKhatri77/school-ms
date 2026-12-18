import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NOTICES } from "@/content/site/notices";
import { formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { ArrowLink } from "@/modules/site/components/blocks";
import { InnerBody, PageHero } from "@/modules/site/components/inner-page";
import { findNotice, isUpcoming } from "@/modules/site/content";

type Props = { params: Promise<{ slug: string }> };

// Only the notices in the content file exist; any other address is a real
// 404 before the page starts streaming.
export const dynamicParams = false;

export function generateStaticParams() {
  return NOTICES.map((notice) => ({ slug: notice.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const notice = findNotice((await params).slug);
  return notice
    ? { title: notice.title, description: notice.body[0] }
    : { title: "Notice" };
}

/** One notice or event in full. Unknown addresses are a 404. */
export default async function NoticePage({ params }: Props) {
  const notice = findNotice((await params).slug);
  if (!notice) notFound();
  const settings = await getDateSettings();
  const date = (iso: string) => formatDate(iso, settings.calendar, "long");
  const upcoming = isUpcoming(notice, todayIso(settings.timeZone));
  const details = notice.eventDate
    ? [
        {
          label: "When",
          value: [date(notice.eventDate), notice.time]
            .filter(Boolean)
            .join(", "),
        },
        ...(notice.place ? [{ label: "Where", value: notice.place }] : []),
      ]
    : [];

  return (
    <>
      <PageHero title={notice.title} path={`/notices/${notice.slug}`}>
        <p className="flex flex-wrap gap-x-4 text-[15px] text-muted-foreground tabular-nums">
          <span>{notice.category}</span>
          <span>
            Posted <time dateTime={notice.date}>{date(notice.date)}</time>
          </span>
          {notice.important ? (
            <span className="font-medium text-hi-fg">Important</span>
          ) : null}
        </p>
      </PageHero>
      <InnerBody path="/notices">
        <article className="space-y-10">
          {details.length > 0 ? (
            <dl className="grid max-w-[68ch] gap-x-8 gap-y-2 border-y border-border py-5 sm:grid-cols-[6rem_minmax(0,1fr)]">
              {details.map((item) => (
                <div key={item.label} className="contents">
                  <dt className="text-muted-foreground">{item.label}</dt>
                  <dd
                    className={
                      item.label === "When" && upcoming
                        ? "text-hi-fg"
                        : undefined
                    }
                  >
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="max-w-[68ch] space-y-4 text-[17px]">
            {notice.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <ArrowLink href="/notices">All notices and events</ArrowLink>
        </article>
      </InnerBody>
    </>
  );
}
