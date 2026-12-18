import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import type { AdmissionStatus } from "../admission-status";

/**
 * One line saying where admissions stand: coral text with a dot while they're
 * open or about to open, muted when they're closed.
 */
export async function AdmissionLine({
  status,
  className,
}: {
  status: AdmissionStatus;
  className?: string;
}) {
  const { calendar } = await getDateSettings();
  const date = (iso: string) => formatDate(iso, calendar, "long");

  if (status.state === "closed") {
    return (
      <p className={cn("text-muted-foreground", className)}>
        Admissions are closed for now. The dates for next year are posted on the
        notices page.
      </p>
    );
  }
  return (
    <p className={cn("flex items-baseline gap-2 text-hi-fg", className)}>
      <span
        aria-hidden
        className="size-2 shrink-0 -translate-y-px rounded-full bg-hi"
      />
      <span>
        {status.state === "open"
          ? `Admissions are open. Apply by ${date(status.closesOn)}.`
          : `Admissions open on ${date(status.opensOn)}.`}
      </span>
    </p>
  );
}
