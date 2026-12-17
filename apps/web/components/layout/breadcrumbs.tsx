"use client";

import { CaretRightIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type Area, isCurrentItem } from "@/lib/nav/areas";

/**
 * Where the user is: the area, then the page. On a page below a nav item
 * (a year under the calendar) the item is a link back and the page's own
 * header names the rest.
 */
export function Breadcrumbs({ area }: { area: Area }) {
  const pathname = usePathname();
  const item = area.items.find((candidate) =>
    isCurrentItem(pathname, candidate, area),
  );

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground">
        <li className="shrink-0">{area.label}</li>
        {item ? (
          <>
            <li aria-hidden className="shrink-0">
              <CaretRightIcon className="size-3" />
            </li>
            <li className="min-w-0 truncate">
              {pathname === item.href ? (
                <span
                  aria-current="page"
                  className="font-medium text-foreground"
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.label}
                </Link>
              )}
            </li>
          </>
        ) : null}
      </ol>
    </nav>
  );
}
