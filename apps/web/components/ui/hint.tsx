"use client";

import { Tooltip } from "@base-ui/react/tooltip";
import { cn } from "@/lib/utils";

/**
 * A short label that appears above an icon-only control on hover or focus,
 * so an icon is never a guess. The control keeps its own aria-label; this is
 * the visual twin. It wraps the control in a span, so it works around
 * triggers that render their own button (dialogs, hold-to-confirm).
 */
export function Hint({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        delay={300}
        closeDelay={0}
        render={<span className={cn("inline-flex", className)} />}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner side="top" sideOffset={6} className="z-50">
          <Tooltip.Popup className="origin-(--transform-origin) rounded-md bg-foreground px-2 py-1 text-[12px] font-medium text-background transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
