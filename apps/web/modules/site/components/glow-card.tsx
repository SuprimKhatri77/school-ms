"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Watermelon's spotlight card (stats-4): a thin rim whose glow follows the
 * pointer, around a white card with a fine diagonal stripe that fades out
 * towards the bottom. `tone` picks stone blue or sand for the glow.
 */
export function GlowCard({
  tone = "primary",
  className,
  children,
}: {
  tone?: "primary" | "hi";
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    ref.current?.style.setProperty("--x", `${event.clientX - box.left}px`);
    ref.current?.style.setProperty("--y", `${event.clientY - box.top}px`);
  }

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      className={cn(
        "group/glow relative rounded-[20px] bg-black/[0.06] p-0.5",
        tone === "primary"
          ? "[--glow:rgb(79_102_124/0.75)]"
          : "[--glow:rgb(201_162_124/0.8)]",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[20px] bg-[radial-gradient(420px_circle_at_var(--x,50%)_var(--y,50%),var(--glow),transparent_40%)] opacity-0 transition-opacity duration-300 group-hover/glow:opacity-100 motion-reduce:transition-none"
      />
      <div className="relative z-10 grid h-full min-h-[200px] content-between gap-1 overflow-hidden rounded-[18px] bg-background p-6">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(45deg,rgb(79_102_124/0.07)_0_1px,transparent_1px_9px)]"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-to-b from-transparent to-white/85"
        />
        {children}
      </div>
    </div>
  );
}
