import { cn } from "@/lib/utils";

const TONES = {
  ok: "text-ok before:bg-ok-mark",
  warn: "text-warn before:bg-warn-mark",
  bad: "text-bad before:bg-bad-mark",
  now: "text-hi-fg before:bg-hi",
  neutral: "text-muted-foreground before:bg-border-strong",
} as const;

/**
 * A state as coloured text with a small dot before it, never a tinted chip:
 * "In progress", "Finished", "Current". The word carries the meaning; the
 * colour only helps scanning a column.
 */
export function Status({
  tone,
  className,
  children,
}: {
  tone: keyof typeof TONES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[12.5px] font-medium whitespace-nowrap before:size-1.5 before:shrink-0 before:rounded-full before:content-['']",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
