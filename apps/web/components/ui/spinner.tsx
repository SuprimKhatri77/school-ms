import { cn } from "@/lib/utils";

/**
 * A small ring that turns while something works. Decorative: the control
 * that shows it says it is busy (aria-busy) or has a status message. With
 * reduced motion it turns slowly instead of stopping, so it still reads as
 * "working".
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      className={cn(
        "size-4 animate-spin motion-reduce:[animation-duration:3s]",
        className,
      )}
    >
      <circle
        cx="8"
        cy="8"
        r="6.25"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.5"
      />
      <path
        d="M14.25 8A6.25 6.25 0 0 0 8 1.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
