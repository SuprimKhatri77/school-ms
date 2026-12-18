"use client";

import { Tabs } from "@base-ui/react/tabs";
import { ArrowRightIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { segCount, segIndicator, segList, segTab } from "./seg-tabs";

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

const tag =
  "rounded-full bg-tint px-2.5 py-0.5 text-[12px] whitespace-nowrap text-muted-foreground";

/**
 * Watermelon's career-1 for notices: All / Notices / Events tabs with counts
 * (the pill slides to the chosen one), and rows in a framed list with their
 * type, "Important" and the date as tags. The list rises in; the address keeps ?type= so a filtered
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
      <Tabs.List aria-label="Show" className={segList}>
        {FILTERS.map((filter) => (
          <Tabs.Tab key={filter.value} value={filter.value} className={segTab}>
            {filter.label}
            <span className={segCount}>
              {rows.filter((row) => matches(row, filter.value)).length}
            </span>
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className={segIndicator} />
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
              <div className="rounded-[22px] bg-tint p-[5px]">
                <ul className="rounded-[18px] bg-background shadow-[0_0_0_1px_rgb(0_0_0/0.05)]">
                  {shown.map((row, index) => (
                    <li
                      key={row.slug}
                      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                      className="site-swap border-t border-border first:border-t-0"
                    >
                      <Link
                        href={`/notices/${row.slug}`}
                        className="group grid grid-cols-[minmax(0,1fr)_20px] items-center gap-x-5 gap-y-2 rounded-[18px] px-[18px] py-4 outline-none transition-colors hover:bg-[#fafbfb] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:grid-cols-[minmax(0,1fr)_auto_20px]"
                      >
                        <span className="min-w-0">
                          <span className="block text-[15.5px] font-semibold group-hover:text-link">
                            {row.title}
                          </span>
                          <span className="mt-0.5 line-clamp-1 text-[13.5px] text-muted-foreground">
                            {row.excerpt}
                          </span>
                        </span>
                        <span className="col-start-1 row-start-2 flex flex-wrap gap-1.5 md:col-start-2 md:row-start-1 md:justify-end">
                          <span className={tag}>{row.category}</span>
                          {row.important ? (
                            <span className={cn(tag, "bg-hi-bg text-hi-fg")}>
                              Important
                            </span>
                          ) : null}
                          {row.eventLabel ? (
                            <span
                              className={cn(
                                tag,
                                row.upcoming && "bg-selected text-primary",
                              )}
                            >
                              {row.eventLabel}
                            </span>
                          ) : (
                            <span className={cn(tag, "tabular-nums")}>
                              <time dateTime={row.date}>{row.dateLabel}</time>
                            </span>
                          )}
                        </span>
                        <ArrowRightIcon
                          aria-hidden
                          className="col-start-2 row-span-2 row-start-1 size-4 text-muted-foreground transition-[translate,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[3px] group-hover:text-link motion-reduce:transition-none md:col-start-3 md:row-span-1"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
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
