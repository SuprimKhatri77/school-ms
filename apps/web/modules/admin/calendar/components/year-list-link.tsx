"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * A year's row in the list beside the calendar. The year open in the pane
 * is tinted and marked as the current page.
 */
export function YearListLink({
  yearId,
  children,
}: {
  yearId: string;
  children: React.ReactNode;
}) {
  const open = useSelectedLayoutSegment() === yearId;
  return (
    <Link
      href={`/admin/calendar/${yearId}`}
      aria-current={open ? "page" : undefined}
      className={cn(
        "flex flex-col gap-0.5 rounded-md px-3 py-2.5 outline-none hover:bg-hover focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        open && "bg-selected hover:bg-selected",
      )}
    >
      {children}
    </Link>
  );
}
