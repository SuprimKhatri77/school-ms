import type { MonthSegment } from "../month-segments";
import type { YearProgress } from "../year-progress";
import { cn } from "@/lib/utils";

/**
 * A year as a row of month columns with its terms laid along them as bars
 * and, while the year runs, a coral "Today" line. A column is as wide as its
 * days, so a bar sits under the months it covers. Gaps between terms show as
 * the bare row. On narrow screens it scrolls sideways inside its own box.
 */
export function YearTimeline({
  progress,
  months,
  startLabel,
  endLabel,
}: {
  progress: YearProgress;
  months: MonthSegment[];
  /** The year's first and last day, as shown under the bars. */
  startLabel: string;
  endLabel: string;
}) {
  const during = progress.phase === "during";
  // Near the right edge the label sits left of the line, so it isn't clipped.
  const labelLeft = progress.today > 88;

  return (
    <div className="space-y-2">
      <div className="relative overflow-x-auto pb-1">
        <div className="relative min-w-[720px] pt-[22px]">
          <div className="flex overflow-hidden rounded-md border border-border">
            {months.map((month, index) => (
              <div
                key={`${month.label}-${index}`}
                style={{ flex: `${month.days} 1 0` }}
                title={month.title}
                className={cn(
                  "min-w-0 truncate border-r border-border px-1.5 py-1.5 text-[12.5px] text-muted-foreground last:border-r-0",
                  month.now && "bg-hi-bg font-semibold text-hi-fg",
                )}
              >
                {month.label}
              </div>
            ))}
          </div>
          <div className="relative mt-2 h-[34px]">
            {progress.segments.map((segment) => (
              <div
                key={segment.id}
                className={cn(
                  "absolute inset-y-0 flex items-center overflow-hidden rounded-md border px-2.5 text-[12.5px] font-medium whitespace-nowrap",
                  segment.current
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border-strong bg-tint text-muted-foreground",
                )}
                style={{
                  left: `${segment.start}%`,
                  width: `calc(${segment.width}% - 3px)`,
                }}
                title={segment.name}
              >
                <span className="truncate">{segment.name}</span>
              </div>
            ))}
          </div>
          {during ? (
            <div
              className="absolute top-0 bottom-0 z-10 w-0.5 -translate-x-1/2 bg-hi"
              style={{ left: `${progress.today}%` }}
            >
              <span
                className={cn(
                  "absolute top-0 text-[11.5px] leading-none font-semibold whitespace-nowrap text-hi-fg",
                  labelLeft ? "right-2" : "left-2",
                )}
              >
                Today
              </span>
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex justify-between gap-4 text-[12.5px] text-muted-foreground tabular">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
    </div>
  );
}
