"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type Area, isCurrentItem, type NavItem } from "@/lib/nav/areas";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";

/** Runs of neighbouring items that share a group heading (or have none). */
function sections(items: readonly NavItem[]) {
  const result: { group?: string; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = result.at(-1);
    if (last && last.group === item.group) last.items.push(item);
    else result.push({ group: item.group, items: [item] });
  }
  return result;
}

/**
 * The current area's pages, under group headings when the items have them.
 * The current one is a raised chip and marked for screen readers too.
 */
export function SidebarNav({ area }: { area: Area }) {
  const pathname = usePathname();

  return (
    <nav aria-label={area.label} className="flex flex-col gap-3">
      {sections(area.items).map((section) => (
        <div key={section.group ?? "main"}>
          {section.group ? (
            <h3 className="px-2 pt-1 pb-1 text-[12.5px] font-medium text-sidebar-muted">
              {section.group}
            </h3>
          ) : null}
          <ul className="flex flex-col gap-px">
            {section.items.map((item) => {
              const current = isCurrentItem(pathname, item, area);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex h-8 items-center gap-2.5 rounded-[10px] px-2 text-sm text-sidebar-muted transition-[background-color,color,box-shadow] outline-none hover:bg-foreground/[0.045] hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                      current &&
                        "raised font-medium text-foreground hover:bg-sidebar-accent hover:text-foreground",
                    )}
                  >
                    <NavIcon
                      name={item.icon}
                      className={cn(
                        "size-[18px] shrink-0",
                        current && "text-primary",
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
