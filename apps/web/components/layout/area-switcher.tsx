"use client";

import { ArrowsLeftRightIcon, CheckIcon } from "@phosphor-icons/react";
import Link from "next/link";
import type { Area } from "@/lib/nav/areas";
import {
  Menu,
  MenuContent,
  MenuLabel,
  MenuLinkItem,
  MenuTrigger,
  MenuGroup,
} from "@/components/ui/menu";

/**
 * The area the user is in, and a switch to their other areas when they hold
 * several roles (an admin who also teaches). One area shows as a plain label.
 */
export function AreaSwitcher({
  current,
  areas,
}: {
  current: Area;
  areas: Area[];
}) {
  const others = areas.filter((area) => area.key !== current.key);
  if (others.length === 0) {
    return (
      <p className="px-3 text-[13px] font-medium text-sidebar-muted">
        {current.label}
      </p>
    );
  }

  return (
    <Menu>
      <MenuTrigger className="flex h-9 w-full items-center justify-between gap-2 border border-sidebar-border px-3 text-left text-[13px] font-medium text-sidebar-foreground outline-none hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring data-popup-open:bg-sidebar-accent/60">
        <span className="truncate">{current.label}</span>
        <ArrowsLeftRightIcon
          aria-hidden
          className="size-4 shrink-0 text-sidebar-muted"
        />
        <span className="sr-only">, switch area</span>
      </MenuTrigger>
      <MenuContent className="w-(--anchor-width) min-w-56">
        <MenuGroup>
          <MenuLabel>Switch to</MenuLabel>
          {areas.map((area) => (
            <MenuLinkItem
              key={area.key}
              closeOnClick
              render={<Link href={area.href} />}
              aria-current={area.key === current.key ? "page" : undefined}
            >
              {area.label}
              {area.key === current.key ? (
                <CheckIcon aria-hidden className="ml-auto" />
              ) : null}
            </MenuLinkItem>
          ))}
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}
