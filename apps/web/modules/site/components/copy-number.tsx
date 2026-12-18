"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** How long "Copied" stays, while the button's fill drains away. */
const SHOWN_MS = 2000;

/**
 * contact-1's copy button: copies a phone number, says "Copied", and its
 * lighter fill drains left to right as that timer runs out. On a phone
 * (coarse pointer) it is a call link instead.
 */
export function CopyNumber({ number }: { number: string }) {
  const [copied, setCopied] = useState(false);
  const [run, setRun] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
    } catch {
      // Clipboard blocked: the number is on the card to copy by hand.
      return;
    }
    clearTimeout(timer.current);
    setCopied(true);
    setRun((value) => value + 1);
    timer.current = setTimeout(() => setCopied(false), SHOWN_MS);
  }

  const button =
    "gloss-primary relative inline-flex h-10 w-full items-center justify-center overflow-hidden rounded-full bg-primary px-4 text-[14.5px] font-medium text-primary-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  return (
    <>
      <a
        href={`tel:${number.replace(/[\s-]/g, "")}`}
        className={cn(button, "pointer-fine:hidden")}
      >
        Call {number}
      </a>
      <button
        type="button"
        onClick={copy}
        className={cn(button, "hidden pointer-fine:inline-flex")}
      >
        {copied ? (
          <span
            key={run}
            aria-hidden
            className="absolute inset-0 origin-left animate-[site-drain_2s_linear_forwards] bg-white/18 motion-reduce:animate-none"
          />
        ) : null}
        <span className="relative" aria-live="polite">
          {copied ? "Copied" : "Copy number"}
        </span>
      </button>
    </>
  );
}
