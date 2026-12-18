import type { PublicAdmissionRound } from "@repo/types";

export type AdmissionStatus =
  | { state: "open"; closesOn: string; count: number }
  | { state: "upcoming"; opensOn: string }
  | { state: "closed" };

/**
 * Where admissions stand today, for the line on the home page and the
 * admissions page: open (the soonest closing date of the open rounds),
 * opening soon (the earliest opening date), or closed.
 */
export function admissionStatus(
  rounds: PublicAdmissionRound[],
): AdmissionStatus {
  const open = rounds.filter((round) => round.state === "open");
  if (open.length > 0) {
    const closesOn = open
      .map((round) => round.closes_on)
      .sort((a, b) => a.localeCompare(b))[0]!;
    return { state: "open", closesOn, count: open.length };
  }
  const upcoming = rounds
    .filter((round) => round.state === "upcoming")
    .map((round) => round.opens_on)
    .sort((a, b) => a.localeCompare(b));
  if (upcoming[0]) return { state: "upcoming", opensOn: upcoming[0] };
  return { state: "closed" };
}
