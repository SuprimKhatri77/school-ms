import { describe, expect, test } from "bun:test";
import type { SelectGroup, SelectOption } from "@/components/form/select-field";
import { currencyOptions, timeZoneOptions, utcOffset } from "./options";

const flat = (options: (SelectOption | SelectGroup)[]) =>
  options.flatMap((option) => ("options" in option ? option.options : option));

describe("timeZoneOptions", () => {
  const options = timeZoneOptions(undefined, new Date("2026-12-17T00:00:00Z"));
  const values = flat(options).map((option) => option.value);

  test("uses today's names for zones ICU lists under old ones", () => {
    expect(values).toContain("Asia/Kathmandu");
    expect(values).toContain("Asia/Kolkata");
    expect(values).not.toContain("Asia/Katmandu");
    expect(values).not.toContain("Asia/Calcutta");
  });

  test("lists UTC first, then zones by region with their offset", () => {
    expect(options[0]).toEqual({
      value: "UTC",
      label: "UTC (Coordinated Universal Time)",
    });
    const asia = options.find(
      (option): option is SelectGroup =>
        "options" in option && option.label === "Asia",
    );
    expect(asia?.options).toContainEqual({
      value: "Asia/Kathmandu",
      label: "Kathmandu (UTC+05:45)",
    });
  });

  test("leaves out names the API refuses", () => {
    expect(
      values.every((value) => value === "UTC" || value.includes("/")),
    ).toBe(true);
  });

  test("keeps a saved zone this runtime doesn't list", () => {
    const withSaved = flat(timeZoneOptions("Antarctica/Nowhere"));
    expect(withSaved).toContainEqual({
      value: "Antarctica/Nowhere",
      label: "Nowhere",
    });
  });
});

describe("utcOffset", () => {
  test("follows daylight saving", () => {
    expect(utcOffset("Europe/London", new Date("2026-07-01T00:00:00Z"))).toBe(
      "UTC+01:00",
    );
    expect(utcOffset("Europe/London", new Date("2026-12-17T00:00:00Z"))).toBe(
      "UTC+00:00",
    );
  });
});

describe("currencyOptions", () => {
  test("names each code", () => {
    expect(currencyOptions(undefined)).toContainEqual({
      value: "NPR",
      label: "NPR · Nepalese Rupee",
    });
  });
});
