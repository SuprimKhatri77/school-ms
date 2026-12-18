import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * What a section shows when it has nothing yet: what would be here, and the
 * next step to get it there (an action, or who to ask).
 */
export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inset-well flex flex-col items-start gap-3 rounded-[18px] px-5 py-6",
        className,
      )}
    >
      {icon ? (
        <div
          className="raised grid size-9 place-items-center rounded-[10px] text-muted-foreground [&_svg]:size-[18px]"
          aria-hidden
        >
          {icon}
        </div>
      ) : null}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold">{title}</h3>
        {children ? (
          <div className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            {children}
          </div>
        ) : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
