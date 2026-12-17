import { flushSync } from "react-dom";

export type ThemeChoice = "light" | "dark" | "system";

/**
 * Changes the theme with the new one opening as a circle from (x, y), where
 * the user clicked. Without View Transitions, or with reduced motion, it just
 * changes.
 */
export function switchTheme(
  setTheme: (theme: ThemeChoice) => void,
  next: ThemeChoice,
  origin: { x: number; y: number },
) {
  const root = document.documentElement;
  const dark =
    next === "dark" ||
    (next === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

  const apply = () => {
    flushSync(() => setTheme(next));
    // next-themes sets the class from an effect; set it here as well so the
    // transition captures the new theme.
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    root.style.colorScheme = dark ? "dark" : "light";
  };

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduceMotion) {
    apply();
    return;
  }

  const { x, y } = origin;
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  const transition = document.startViewTransition(apply);
  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 480,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {
      // The transition was skipped (another one started); the theme is set.
    });
}
