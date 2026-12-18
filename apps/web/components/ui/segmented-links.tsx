"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * A row of link tabs in a pressed track; the current one sits on a raised
 * pill that slides to the next tab when it changes.
 */
export function SegmentedLinks({
  id,
  label,
  items,
}: {
  id: string;
  label: string;
  items: { key: string; label: string; href: string; current: boolean }[];
}) {
  const reduced = useReducedMotion();

  return (
    // Capped at its row's width, so on a phone the track scrolls sideways
    // instead of the page.
    <nav aria-label={label} className="max-w-full min-w-0">
      <div className="inline-flex max-w-full overflow-x-auto rounded-full p-1 inset-well [scrollbar-width:none]">
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            scroll={false}
            aria-current={item.current ? "page" : undefined}
            className={cn(
              "relative isolate h-8 shrink-0 rounded-full px-3.5 text-[13px] leading-8 font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
              item.current && "text-foreground",
            )}
          >
            {item.current ? (
              <motion.span
                layoutId={`segmented-${id}`}
                aria-hidden
                className="absolute inset-0 -z-10 rounded-full raised"
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 380, damping: 30, mass: 0.9 }
                }
              />
            ) : null}
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
