import { CheckIcon } from "@phosphor-icons/react/ssr";
import type { AdmissionDate } from "@/content/site/school";
import { daysBetween } from "@/lib/dates/dates";
import { cn } from "@/lib/utils";

type State = "past" | "open" | "next" | "later";

function stateOf(item: AdmissionDate, today: string, isNext: boolean): State {
  if (item.until && item.date <= today && today <= item.until) return "open";
  if ((item.until ?? item.date) < today) return "past";
  return isNext ? "next" : "later";
}

function fromToday(days: number) {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/**
 * The admission dates as a changelog: a line down the side with a dot for
 * each date, solid up to today and dashed after it, and a "Today" marker
 * between what has happened and what hasn't. The date that is open now and
 * the next one get a tag, and each says what to bring.
 */
export function AdmissionDates({
  items,
  today,
  todayLabel,
}: {
  items: readonly AdmissionDate[];
  today: string;
  todayLabel: string;
}) {
  const nextIndex = items.findIndex((item) => item.date > today);
  const last = items.length - 1;

  return (
    <ol className="mt-12">
      {items.map((item, index) => {
        const state = stateOf(item, today, index === nextIndex);
        const ahead = state === "next" || state === "later";
        const days = ahead ? daysBetween(today, item.date) : 0;
        return (
          <li key={item.title} className="contents">
            {index === nextIndex ? <TodayRow label={todayLabel} /> : null}
            <div className="group site-reveal grid lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-12">
              <p
                className={cn(
                  "hidden pt-0.5 text-[15px] lg:block",
                  ahead ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className="block font-medium tabular-nums">
                  {item.when}
                </span>
                {ahead ? (
                  <span className="mt-0.5 block text-[14px] text-hi-fg tabular-nums">
                    {fromToday(days)}
                  </span>
                ) : null}
              </p>
              <div className="relative pb-10 pl-10">
                {/* The line, solid where the dates have passed. */}
                {index < last ? (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-5 bottom-0 left-[7px] border-l-2",
                      ahead
                        ? "border-dashed border-border-strong"
                        : "border-primary",
                    )}
                  />
                ) : null}
                <Dot state={state} final={index === last} />
                <p className="text-[14px] text-hi-fg tabular-nums lg:hidden">
                  {item.when}
                  {ahead ? ` · ${fromToday(days).toLowerCase()}` : null}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3
                    className={cn(
                      "font-serif text-[22px] leading-snug transition-colors duration-200",
                      state === "past" && "text-muted-foreground",
                    )}
                  >
                    {item.title}
                  </h3>
                  {state === "open" ? (
                    <span className="inline-flex items-center gap-2 rounded-full bg-background px-2.5 py-0.5 text-[13px] font-medium text-[#2f6b47]">
                      <span
                        aria-hidden
                        className="site-live size-1.5 rounded-full bg-current"
                      />
                      Open now
                    </span>
                  ) : state === "next" ? (
                    <span className="rounded-full bg-hi-bg px-2.5 py-0.5 text-[13px] font-medium text-hi-fg">
                      Next
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 max-w-[62ch] text-[15px] text-muted-foreground">
                  {item.text}
                </p>
                {item.need && state !== "past" ? (
                  <ul
                    aria-label="What you need"
                    className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-[14px]"
                  >
                    {item.need.map((thing) => (
                      <li key={thing} className="flex items-center gap-2">
                        <CheckIcon
                          aria-hidden
                          weight="bold"
                          className="size-3.5 text-primary"
                        />
                        {thing}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Dot({ state, final }: { state: State; final: boolean }) {
  if (final) {
    return (
      <span
        aria-hidden
        className="absolute top-[7px] left-[2px] size-3 rotate-45 rounded-[3px] bg-hi transition-transform duration-300 group-hover:rotate-[135deg] motion-reduce:transition-none"
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "absolute top-[5px] left-0 grid size-4 place-items-center rounded-full border-2 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-125 motion-reduce:transition-none",
        state === "past" && "border-primary bg-primary text-white",
        state === "open" &&
          "border-primary bg-background ring-4 ring-primary/15",
        (state === "next" || state === "later") &&
          "border-border-strong bg-tint",
      )}
    >
      {state === "past" ? (
        <CheckIcon weight="bold" className="size-2.5" />
      ) : null}
    </span>
  );
}

/** Where today falls between the dates. */
function TodayRow({ label }: { label: string }) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-12">
      <span className="hidden lg:block" />
      <div className="relative flex items-center pb-10">
        <span
          aria-hidden
          className="absolute top-0 h-1/2 left-[7px] border-l-2 border-primary"
        />
        <span
          aria-hidden
          className="absolute top-1/2 bottom-0 left-[7px] border-l-2 border-dashed border-border-strong"
        />
        <span className="relative z-[1] -ml-px rounded-full bg-foreground px-3 py-1 text-[13px] font-medium text-background">
          Today, {label}
        </span>
        <span aria-hidden className="ml-3 h-px flex-1 bg-border-strong" />
      </div>
    </div>
  );
}
