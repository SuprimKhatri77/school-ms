import { cn } from "@/lib/utils";
import type { YearProgress } from "../year-progress";

/**
 * A year as a line from its first day to its last, its terms laid along it
 * and today marked while the year runs. Gaps between terms show as the bare
 * line.
 */
export function YearTimeline({
  progress,
  startLabel,
  endLabel,
}: {
  progress: YearProgress;
  /** The year's first and last day, as shown under the line. */
  startLabel: string;
  endLabel: string;
}) {
  return (
    <div className="space-y-2">
      <div className="relative h-12 border border-border bg-muted">
        {progress.segments.map((segment) => (
          <div
            key={segment.id}
            className={cn(
              "absolute inset-y-0 flex items-center overflow-hidden border-x border-background px-2 text-[13px] font-medium whitespace-nowrap",
              segment.current
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground",
            )}
            style={{ left: `${segment.start}%`, width: `${segment.width}%` }}
            title={segment.name}
          >
            <span className="truncate">{segment.name}</span>
          </div>
        ))}
        {progress.phase === "during" ? (
          <div
            className="absolute -inset-y-1.5 w-0.5 -translate-x-1/2 bg-crimson"
            style={{ left: `${progress.today}%` }}
          >
            <span className="sr-only">Today</span>
          </div>
        ) : null}
      </div>
      <div className="flex justify-between text-[13px] text-muted-foreground tabular">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
    </div>
  );
}
