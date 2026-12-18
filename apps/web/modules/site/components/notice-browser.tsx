"use client";

import { Tabs } from "@base-ui/react/tabs";
import Link from "next/link";

/** A notice as the list shows it, its dates already written out. */
export type NoticeRow = {
  slug: string;
  title: string;
  category: "Notice" | "Event";
  important: boolean;
  date: string;
  dateLabel: string;
  /** Events only: "On 27 Poush" ahead, "Held on 3 Mangsir" after. */
  eventLabel?: string;
  upcoming: boolean;
  excerpt: string;
};

export type NoticeFilter = "all" | "notice" | "event";

const FILTERS: { value: NoticeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "notice", label: "Notices" },
  { value: "event", label: "Events" },
];

function matches(row: NoticeRow, filter: NoticeFilter) {
  return filter === "all" || row.category.toLowerCase() === filter;
}

/**
 * Notices with All / Notices / Events tabs. The underline slides to the
 * chosen tab and the list rises in; the address keeps ?type= so a filtered
 * list can be shared, and the server renders the same filter first.
 */
export function NoticeBrowser({
  rows,
  initial,
}: {
  rows: NoticeRow[];
  initial: NoticeFilter;
}) {
  function onValueChange(value: NoticeFilter) {
    const url = value === "all" ? "/notices" : `/notices?type=${value}`;
    window.history.replaceState(null, "", url);
  }

  return (
    <Tabs.Root
      defaultValue={initial}
      onValueChange={onValueChange}
      className="space-y-6"
    >
      <Tabs.List
        aria-label="Show"
        className="relative z-0 flex gap-6 border-b border-border"
      >
        {FILTERS.map((filter) => (
          <Tabs.Tab
            key={filter.value}
            value={filter.value}
            className="-mb-px rounded-sm py-2.5 text-[15px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-active:font-medium data-active:text-foreground"
          >
            {filter.label}
            <span className="ml-1.5 text-[13px] text-muted-foreground tabular-nums">
              {rows.filter((row) => matches(row, filter.value)).length}
            </span>
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className="absolute bottom-[-1px] left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-primary transition-[translate,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" />
      </Tabs.List>

      {FILTERS.map((filter) => {
        const shown = rows.filter((row) => matches(row, filter.value));
        return (
          <Tabs.Panel
            key={filter.value}
            value={filter.value}
            className="outline-none"
          >
            {shown.length > 0 ? (
              <ul className="divide-y divide-border border-b border-border">
                {shown.map((row, index) => (
                  <li
                    key={row.slug}
                    style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                    className="site-rise group grid gap-1 py-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8"
                  >
                    <p className="text-[14px] text-muted-foreground tabular-nums">
                      <time dateTime={row.date}>{row.dateLabel}</time>
                    </p>
                    <div className="min-w-0 space-y-1">
                      <p className="flex flex-wrap gap-x-3 text-[14px]">
                        <span className="text-muted-foreground">
                          {row.category}
                        </span>
                        {row.important ? (
                          <span className="font-medium text-hi-fg">
                            Important
                          </span>
                        ) : null}
                        {row.eventLabel ? (
                          <span
                            className={
                              row.upcoming
                                ? "text-hi-fg"
                                : "text-muted-foreground"
                            }
                          >
                            {row.eventLabel}
                          </span>
                        ) : null}
                      </p>
                      <Link
                        href={`/notices/${row.slug}`}
                        className="inline-block rounded-sm font-serif text-[22px] leading-snug underline-offset-4 outline-none transition-colors hover:text-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {row.title}
                      </Link>
                      <p className="line-clamp-2 max-w-[68ch] text-[15px] text-muted-foreground">
                        {row.excerpt}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                Nothing has been posted yet.
              </p>
            )}
          </Tabs.Panel>
        );
      })}
    </Tabs.Root>
  );
}
