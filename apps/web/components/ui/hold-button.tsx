"use client";

import { useEffect, useRef, useState } from "react";
import type { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { VariantProps } from "class-variance-authority";

const HOLD_MS = 1200;
const ARMED_MS = 5000;

/**
 * A button for actions that are hard to undo, confirmed one of two ways:
 * - Hold it (mouse, touch, or Space/Enter) while a fill shows how long is
 *   left; letting go early cancels.
 * - Press it twice: the first press asks again, the second confirms. This is
 *   the way for screen readers, which can only click, and it lapses after a
 *   few seconds or when focus leaves.
 */
export function HoldButton({
  onConfirm,
  pending = false,
  pendingText = "Working…",
  confirmText = "Press again to confirm",
  armedLabel,
  children,
  variant = "destructive",
  size,
  className,
  disabled,
}: {
  onConfirm: () => void;
  pending?: boolean;
  /** Announced to screen readers while the action runs. */
  pendingText?: string;
  /** The label after a first press, until the second. */
  confirmText?: string;
  /**
   * What the button shows after a first press, if not confirmText: a short
   * word for an icon-only button, such as "Delete?".
   */
  armedLabel?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
} & VariantProps<typeof buttonVariants>) {
  const [holding, setHolding] = useState(false);
  const [armed, setArmed] = useState(false);
  // Once it has been armed, its label blurs in on each swap; not before, so
  // a page of these buttons doesn't animate on load.
  const [swapped, setSwapped] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A pointer hold that completed still ends in a click; that click is not a
  // first press.
  const heldToConfirm = useRef(false);

  function confirm() {
    disarm();
    onConfirm();
  }

  function startHold() {
    if (disabled || pending || holdTimer.current) return;
    heldToConfirm.current = false;
    setHolding(true);
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      heldToConfirm.current = true;
      setHolding(false);
      confirm();
    }, HOLD_MS);
  }

  /** Stops a hold; true if one was under way (released early). */
  function stopHold(): boolean {
    const wasHolding = holdTimer.current !== null;
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
    setHolding(false);
    return wasHolding;
  }

  function disarm() {
    if (armTimer.current) clearTimeout(armTimer.current);
    armTimer.current = null;
    setArmed(false);
  }

  function press() {
    if (disabled || pending) return;
    if (armed) {
      confirm();
      return;
    }
    setArmed(true);
    setSwapped(true);
    armTimer.current = setTimeout(disarm, ARMED_MS);
  }

  useEffect(
    () => () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
      if (armTimer.current) clearTimeout(armTimer.current);
    },
    [],
  );

  const status = pending ? pendingText : armed ? confirmText : "";

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        pending={pending}
        disabled={disabled}
        className={cn(
          // No long-press menu or text selection on touch screens: either
          // cancels the hold partway.
          "touch-none overflow-hidden select-none [-webkit-touch-callout:none]",
          className,
        )}
        onPointerDown={(event) => {
          if (event.button === 0) startHold();
        }}
        onPointerUp={() => stopHold()}
        onPointerLeave={() => stopHold()}
        onPointerCancel={() => stopHold()}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if ((event.key === " " || event.key === "Enter") && !event.repeat) {
            // Handled here and on key up, instead of as a click.
            event.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") {
            // Space would also click on key up; that would count twice.
            event.preventDefault();
            // A short press counts as a press; a completed hold already fired.
            if (stopHold()) press();
          }
        }}
        onBlur={() => {
          stopHold();
          disarm();
        }}
        onClick={(event) => {
          event.preventDefault();
          if (heldToConfirm.current) {
            heldToConfirm.current = false;
            return;
          }
          press();
        }}
        aria-description="Hold, or press twice, to confirm"
        title="Hold, or press twice, to confirm"
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-0 left-0 bg-current opacity-15",
            holding
              ? "w-full transition-[width] ease-linear"
              : "w-0 transition-[width] duration-200 ease-out",
          )}
          style={holding ? { transitionDuration: `${HOLD_MS}ms` } : undefined}
        />
        <span
          key={armed ? "armed" : "idle"}
          className={cn(
            "relative",
            swapped &&
              "animate-[label-swap_0.32s_cubic-bezier(0.2,1,0.4,1)] motion-reduce:animate-none",
          )}
        >
          {armed ? (armedLabel ?? confirmText) : children}
        </span>
      </Button>
      <span role="status" className="sr-only">
        {status}
      </span>
    </>
  );
}
