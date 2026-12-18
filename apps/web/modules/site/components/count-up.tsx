"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** The first number in a figure ("3.24", "98%", "1,280", "17 to 1"). */
const NUMBER = /\d[\d,]*(?:\.\d+)?/;

/**
 * A figure whose number counts up from zero the first time it scrolls into
 * view, keeping the text around it ("%", " to 1"). The server's HTML and
 * screen readers get the final figure; with reduced motion, or when the
 * figure is already on screen as the page loads, it simply shows.
 */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(value);
  const armed = useRef(false);

  const match = value.match(NUMBER);
  const target = match ? Number(match[0].replace(/,/g, "")) : null;
  const decimals = match?.[0].split(".")[1]?.length ?? 0;
  const grouped = match?.[0].includes(",") ?? false;

  // Below the fold at load: start from zero, ready to count when it appears.
  useEffect(() => {
    if (target === null || reduceMotion || !ref.current) return;
    if (ref.current.getBoundingClientRect().top > window.innerHeight) {
      armed.current = true;
      setShown(value.replace(NUMBER, (0).toFixed(decimals)));
    }
  }, [target, reduceMotion, value, decimals]);

  useEffect(() => {
    if (!inView || !armed.current || target === null) return;
    armed.current = false;
    const format = (n: number) =>
      grouped
        ? n.toLocaleString("en-IN", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })
        : n.toFixed(decimals);
    const controls = animate(0, target, {
      duration: 1.4,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (n) => setShown(value.replace(NUMBER, format(n))),
    });
    return () => controls.stop();
  }, [inView, target, value, decimals, grouped]);

  return (
    <span ref={ref}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>{shown}</span>
    </span>
  );
}
