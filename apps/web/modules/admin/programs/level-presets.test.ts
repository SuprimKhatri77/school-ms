import { describe, expect, test } from "bun:test";
import { LEVEL_PRESETS } from "./level-presets";

describe("LEVEL_PRESETS", () => {
  test("Grade 1 to 10 has ten grades in order", () => {
    const names = LEVEL_PRESETS[0]!.names;
    expect(names).toHaveLength(10);
    expect(names[0]).toBe("Grade 1");
    expect(names[9]).toBe("Grade 10");
  });

  test("the pre-school preset starts with Nursery, LKG, UKG", () => {
    const names = LEVEL_PRESETS[1]!.names;
    expect(names.slice(0, 4)).toEqual(["Nursery", "LKG", "UKG", "Grade 1"]);
    expect(names).toHaveLength(13);
  });

  test("semesters and years", () => {
    expect(LEVEL_PRESETS[2]!.names).toHaveLength(8);
    expect(LEVEL_PRESETS[3]!.names).toEqual([
      "Year 1",
      "Year 2",
      "Year 3",
      "Year 4",
    ]);
  });

  test("every name fits the 60 character limit and none repeat", () => {
    for (const { names } of LEVEL_PRESETS) {
      expect(new Set(names).size).toBe(names.length);
      for (const name of names) expect(name.length).toBeLessThanOrEqual(60);
    }
  });
});
