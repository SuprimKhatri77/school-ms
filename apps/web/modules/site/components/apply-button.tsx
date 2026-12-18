"use client";

import { ArrowRightIcon } from "@phosphor-icons/react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MotionLink = motion.create(Link);

/** How far the button follows the pointer, at most, in pixels. */
const PULL = 6;

/**
 * The site's one filled action. On hover a band of light crosses it, an
 * arrow slides in after the label and the button lifts; it presses in when
 * clicked. `magnetic` also lets it
 * lean a few pixels toward a mouse pointer (not touch, not with reduced
 * motion), for the big buttons in the hero. `beam` sends a light round the
 * rim and shows a breathing dot, for the header while admissions are open.
 */
export function ApplyButton({
  href,
  children,
  magnetic = false,
  beam = false,
  className,
}: {
  href: string;
  children: React.ReactNode;
  magnetic?: boolean;
  beam?: boolean;
  className?: string;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const x = useSpring(useMotionValue(0), {
    stiffness: 260,
    damping: 18,
    mass: 0.4,
  });
  const y = useSpring(useMotionValue(0), {
    stiffness: 260,
    damping: 18,
    mass: 0.4,
  });
  const follows = magnetic && !reduceMotion;

  function onPointerMove(event: React.PointerEvent<HTMLAnchorElement>) {
    if (!follows || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
    const dy = (event.clientY - (box.top + box.height / 2)) / (box.height / 2);
    x.set(dx * PULL);
    y.set(dy * PULL * 0.6);
  }

  function reset() {
    x.set(0);
    y.set(0);
  }

  return (
    <MotionLink
      href={href}
      // Keyed on the prop only, so server and client render the same style;
      // under reduced motion the values just never move.
      style={magnetic ? { x, y } : undefined}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      className={cn(
        buttonVariants(),
        "group/apply gap-0 transition-[background-color,box-shadow,filter,translate,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-px hover:shadow-[var(--shadow-pillow),0_8px_20px_-8px_color-mix(in_oklch,var(--primary)_70%,transparent)] active:translate-y-0 active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        beam && "site-beam",
        className,
      )}
    >
      {/*
        The shine is clipped by its own layer: clipping the button itself
        would cut off the beam, which sits just outside its edge.
      */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] motion-reduce:hidden"
      >
        <span className="absolute inset-y-0 -left-full w-full bg-linear-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover/apply:translate-x-[200%]" />
      </span>
      {beam ? (
        <span
          aria-hidden
          className="site-live mr-2 size-1.5 shrink-0 rounded-full bg-current text-[#a6e8bd]"
        />
      ) : null}
      <span>{children}</span>
      {/* Takes no room until hover, then slides in from the label. */}
      <span
        aria-hidden
        className="grid w-0 overflow-hidden opacity-0 transition-[width,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/apply:ml-2 group-hover/apply:w-4 group-hover/apply:opacity-100 group-focus-visible/apply:ml-2 group-focus-visible/apply:w-4 group-focus-visible/apply:opacity-100 motion-reduce:transition-none"
      >
        <ArrowRightIcon className="size-4 -translate-x-1 transition-transform duration-200 group-hover/apply:translate-x-0 motion-reduce:transition-none" />
      </span>
    </MotionLink>
  );
}
