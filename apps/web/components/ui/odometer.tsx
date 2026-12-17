"use client";

import { motion, useReducedMotion } from "motion/react";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const format = new Intl.NumberFormat("en-IN");

/**
 * A number whose digits roll to the new value, like an odometer, when it
 * changes. The first paint (the server's HTML) already shows the right
 * number. Screen readers get the plain number; with reduced motion the digits
 * jump instead of rolling. Grouped the South Asian way (1,00,000), as people
 * here read counts.
 */
export function Odometer({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  // Only changes the transition, never the markup: the server can't know the
  // setting, so different markup would break hydration.
  const reduceMotion = useReducedMotion() ?? false;
  const text = format.format(value);

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex overflow-hidden leading-none">
        {Array.from(text).map((char, index) =>
          /\d/.test(char) ? (
            <Digit
              // Keyed from the right, so units stay units as the number grows.
              key={text.length - index}
              digit={Number(char)}
              delay={index * 0.04}
              instant={reduceMotion}
            />
          ) : (
            <span key={`sep-${text.length - index}`}>{char}</span>
          ),
        )}
      </span>
    </span>
  );
}

function Digit({
  digit,
  delay,
  instant,
}: {
  digit: number;
  delay: number;
  instant: boolean;
}) {
  return (
    <span className="relative inline-block h-[1em] overflow-hidden tabular">
      {/* Sizes the column to this font's digit. */}
      <span className="invisible block leading-none">{digit}</span>
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col"
        // Start at the value itself, so the HTML shows the real digit before
        // JavaScript runs; later changes roll.
        initial={false}
        animate={{ y: `${-digit}em` }}
        transition={
          instant
            ? { duration: 0 }
            : { type: "spring", stiffness: 140, damping: 22, delay }
        }
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1em] leading-none">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}
