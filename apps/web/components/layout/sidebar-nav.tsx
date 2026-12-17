"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type Area, isCurrentItem } from "@/lib/nav/areas";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";

/** The current area's pages. The current one is marked for screen readers too. */
export function SidebarNav({ area }: { area: Area }) {
  const pathname = usePathname();

  return (
    <nav aria-label={area.label}>
      <ul className="flex flex-col gap-0.5">
        {area.items.map((item) => {
          const current = isCurrentItem(pathname, item, area);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 px-3 text-sm font-medium text-sidebar-muted transition-colors outline-none hover:bg-sidebar-accent/60 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                  current &&
                    "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <NavIcon
                  name={item.icon}
                  className={cn("size-5", current && "text-sidebar-foreground")}
                />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
