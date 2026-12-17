import { cn } from "@/lib/utils";

/**
 * A placeholder block shaped like the content it stands for, with a shimmer
 * (a still block under reduced motion). Hidden from screen readers: wrap a
 * group of them in <LoadingRegion> so they hear one "Loading" instead.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-slot="skeleton"
      className={cn("skeleton", className)}
    />
  );
}

/** A line of text: a skeleton at the text's height, as wide as given. */
export function SkeletonText({ className }: { className?: string }) {
  return <Skeleton className={cn("h-3.5 w-40 max-w-full", className)} />;
}

/**
 * Wraps the skeletons of one section: screen readers hear "Loading <label>"
 * once. A live region reads its text, not its label, so the words are inside.
 */
export function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Loading {label}…</span>
      {children}
    </div>
  );
}
