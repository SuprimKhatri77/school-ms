import type { Metadata } from "next";
import { formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { InnerBody, PageHero } from "@/modules/site/components/inner-page";
import {
  NoticeBrowser,
  type NoticeFilter,
  type NoticeRow,
} from "@/modules/site/components/notice-browser";
import {
  allNotices,
  categoryFromParam,
  isUpcoming,
} from "@/modules/site/content";

export const metadata: Metadata = {
  title: "Notices and events",
  description: "Notices from the school office, and the events coming up.",
};

/** Every notice and event, important first then newest; ?type= picks the tab. */
export default async function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  const { type } = await searchParams;
  const category = categoryFromParam(Array.isArray(type) ? type[0] : type);
  const settings = await getDateSettings();
  const today = todayIso(settings.timeZone);
  const date = (iso: string) => formatDate(iso, settings.calendar, "long");
  const rows: NoticeRow[] = allNotices().map((notice) => {
    const upcoming = isUpcoming(notice, today);
    return {
      slug: notice.slug,
      title: notice.title,
      category: notice.category,
      important: Boolean(notice.important),
      date: notice.date,
      dateLabel: date(notice.date),
      eventLabel: notice.eventDate
        ? `${upcoming ? "On" : "Held on"} ${date(notice.eventDate)}`
        : undefined,
      upcoming,
      excerpt: notice.body[0] ?? "",
    };
  });
  const initial: NoticeFilter =
    category === "Notice" ? "notice" : category === "Event" ? "event" : "all";

  return (
    <>
      <PageHero
        title="Notices and events"
        lead="What the school office has posted for students and families, newest first."
      />
      <InnerBody path="/notices">
        <NoticeBrowser rows={rows} initial={initial} />
      </InnerBody>
    </>
  );
}
