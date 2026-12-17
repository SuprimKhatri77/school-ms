"use client";

import { ListIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { NAV_ITEMS } from "@/modules/site/content";
import { cn } from "@/lib/utils";

const focus = "outline-none focus-visible:ring-2 focus-visible:ring-ring";

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * The public pages' navigation: a row of links on wide screens and a menu
 * button that opens the same links as a list on phones. Client side only to
 * mark the current page and to open and close the phone menu.
 */
export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <nav aria-label="Main" className="hidden md:block">
        <ul className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const current = isCurrent(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
                    current && "font-medium text-foreground",
                    focus,
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        className={cn(
          "order-last inline-flex size-[34px] items-center justify-center rounded-md border border-border md:hidden",
          focus,
        )}
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <XIcon aria-hidden /> : <ListIcon aria-hidden />}
      </button>

      {open ? (
        <nav
          id="site-menu"
          aria-label="Main"
          className="absolute inset-x-0 top-14 z-20 border-b border-border bg-background px-4 py-2 md:hidden"
        >
          <ul>
            {NAV_ITEMS.map((item) => {
              const current = isCurrent(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "block rounded-md py-2.5 text-sm",
                      current ? "font-medium" : "text-muted-foreground",
                      focus,
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
