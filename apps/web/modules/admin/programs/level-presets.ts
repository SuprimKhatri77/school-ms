/** A quick way to fill an empty level list. */
export type LevelPreset = { label: string; names: string[] };

const range = (from: number, to: number, prefix: string): string[] =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix} ${from + i}`);

export const LEVEL_PRESETS: readonly LevelPreset[] = [
  { label: "Grade 1 to 10", names: range(1, 10, "Grade") },
  {
    label: "Nursery, LKG, UKG, Grade 1 to 10",
    names: ["Nursery", "LKG", "UKG", ...range(1, 10, "Grade")],
  },
  { label: "Semester 1 to 8", names: range(1, 8, "Semester") },
  { label: "Year 1 to 4", names: range(1, 4, "Year") },
];
