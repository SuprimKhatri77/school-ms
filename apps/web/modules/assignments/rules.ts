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

/** A score rounded to two decimals, so 16.200000000000003 reads 16.2. */
export function roundScore(score: number): number {
  return Math.round(score * 100) / 100;
}

/** "16.2 / 20", or just "16.2" when the work has no points to be out of. */
export function scoreText(score: number, points: number | null): string {
  const shown = roundScore(score);
  return points === null ? `${shown}` : `${shown} / ${points}`;
}

/**
 * A score after the late penalty: "18" with 10% off is 16.2. A missing or
 * zero penalty leaves the score as it is. Worked in whole hundredths,
 * rounding half up, exactly as the API does (finalScore in grading.go), so the
 * preview matches what the student is shown: 8.5 with 5% off is 8.08.
 */
export function penalisedScore(
  score: number,
  penaltyPercent: number | null,
): number {
  if (!penaltyPercent) return roundScore(score);
  const cents = Math.round(score * 100);
  return Math.floor((cents * (100 - penaltyPercent) + 50) / 100) / 100;
}
