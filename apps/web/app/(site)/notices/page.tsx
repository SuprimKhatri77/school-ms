import type { Metadata } from "next";
import Link from "next/link";
import { todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import { NoticeRow } from "@/modules/site/components/notice-row";
import { PageHeader } from "@/modules/site/components/page-header";
import {
  allNotices,
  categoryFromParam,
  isUpcoming,
} from "@/modules/site/content";

export const metadata: Metadata = { title: "Notices and events" };

const FILTERS = [
  { label: "All", href: "/notices", value: undefined },
  { label: "Notices", href: "/notices?type=notice", value: "Notice" },
  { label: "Events", href: "/notices?type=event", value: "Event" },
] as const;

/** Every notice and event, newest first, filtered by category with ?type=. */
export default async function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  const { type } = await searchParams;
  const category = categoryFromParam(Array.isArray(type) ? type[0] : type);
  const settings = await getDateSettings();
  const today = todayIso(settings.timeZone);
  const notices = allNotices().filter(
    (notice) => !category || notice.category === category,
  );

  return (
    <>
      <PageHeader
        title="Notices and events"
        lead="News for students and families. A coral dot marks an event that has not happened yet."
      />
      <nav aria-label="Filter by type">
        <ul className="flex gap-1">
          {FILTERS.map((filter) => {
            const current = filter.value === category;
            return (
              <li key={filter.label}>
                <Link
                  href={filter.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    current
                      ? "font-medium text-link underline underline-offset-8"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {filter.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {notices.length > 0 ? (
        <ul className="divide-y divide-border border-y border-border">
          {notices.map((notice) => (
            <NoticeRow
              key={notice.slug}
              notice={notice}
              upcoming={isUpcoming(notice, today)}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing posted yet.</p>
      )}
    </>
  );
}
