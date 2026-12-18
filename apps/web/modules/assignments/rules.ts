import type { LatePolicy } from "@repo/types";

/** "Not scored" or the points, for the list and the details. */
export function pointsText(points: number | null): string {
  return points === null ? "Not scored" : `${points}`;
}

/** "20 points", "1 point" or "Not scored", for a line of other details. */
export function pointsLabel(points: number | null): string {
  if (points === null) return "Not scored";
  return points === 1 ? "1 point" : `${points} points`;
}

/**
 * The late-work rule as a sentence. `until` is the cutoff already shown as a
 * date and time (null for no cutoff).
 */
export function latePolicySentence(
  policy: LatePolicy,
  penaltyPercent: number | null,
  until: string | null,
): string {
  const end = until ? `, until ${until}` : "";
  switch (policy) {
    case "none":
      return "Not accepted after the due time";
    case "accept":
      return `Accepted and marked late${end}`;
    case "penalty":
      return `Accepted with ${penaltyPercent ?? 0}% off the score${end}`;
  }
}
