import { describe, expect, test } from "bun:test";
import { addBsDays, daysBetweenBs } from "bikram-sambat-ts";
import {
  bsToIso,
  dateLeaf,
  daysBetween,
  DEFAULT_DATE_SETTINGS,
  formatDate,
  formatDateTime,
  isoToBs,
  toDateSettings,
  todayIso,
} from "./dates";

const nepal = { calendar: "bs", timeZone: "Asia/Kathmandu" } as const;

describe("isoToBs and bsToIso", () => {
  test("convert both ways, on the BS new year", () => {
    expect(isoToBs("2026-04-14")).toEqual({ year: 2083, month: 1, day: 1 });
    expect(isoToBs("2026-04-13")).toEqual({ year: 2082, month: 12, day: 30 });
    expect(bsToIso({ year: 2083, month: 1, day: 1 })).toBe("2026-04-14");
  });

  test("round-trip every supported day, whatever the machine's zone", () => {
    // Pacific/Apia skipped 2011-12-30; a local-midnight conversion run there
    // gives one date twice and loses another. These work in UTC instead.
    const first = { year: 1979, month: 1, day: 1 };
    const last = { year: 2100, month: 12, day: 30 };
    const total = daysBetweenBs(first, last);
    let iso = bsToIso(first);
    for (let i = 0; i <= total; i++) {
      const bs = addBsDays(first, i);
      expect(bsToIso(bs)).toBe(iso);
      expect(isoToBs(iso)).toEqual(bs);
      const next = new Date(`${iso}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      iso = next.toISOString().slice(0, 10);
    }
    expect(isoToBs("2011-12-30")).toEqual({ year: 2068, month: 9, day: 15 });
  });

  test("refuse malformed and impossible dates", () => {
    expect(() => isoToBs("2026-4-14")).toThrow();
    expect(() => isoToBs("2026-02-30")).toThrow();
    expect(() => isoToBs("3000-01-01")).toThrow();
    expect(() => bsToIso({ year: 2082, month: 12, day: 31 })).toThrow();
  });
});

describe("formatDate", () => {
  test("in Bikram Sambat", () => {
    expect(formatDate("2026-12-17", "bs", "short")).toBe("2083-09-02");
    expect(formatDate("2026-12-17", "bs")).toBe("2 Poush 2083");
    expect(formatDate("2026-12-17", "bs", "long")).toBe(
      "Thursday, 2 Poush 2083",
    );
  });

  test("in Gregorian", () => {
    expect(formatDate("2026-12-17", "ad", "short")).toBe("2026-12-17");
    expect(formatDate("2026-12-17", "ad")).toBe("17 Dec 2026");
    expect(formatDate("2026-12-17", "ad", "long")).toBe(
      "Thursday, 17 December 2026",
    );
  });

  test("gives back what it can't show instead of throwing", () => {
    expect(formatDate("3000-01-01", "bs")).toBe("3000-01-01");
    expect(formatDate("2026-02-30", "ad")).toBe("2026-02-30");
  });

  test("keeps four-digit years in short Gregorian dates", () => {
    expect(formatDate("0050-03-01", "ad", "short")).toBe("0050-03-01");
  });
});

describe("toDateSettings", () => {
  test("takes the institution's calendar and zone", () => {
    expect(
      toDateSettings({ calendar: "ad", timezone: "Europe/London" }),
    ).toEqual({ calendar: "ad", timeZone: "Europe/London" });
  });

  test("falls back for what the app can't use", () => {
    // An API from before the calendar column; a zone Go has but Intl doesn't.
    expect(toDateSettings({ timezone: "Factory" })).toEqual(
      DEFAULT_DATE_SETTINGS,
    );
    expect(toDateSettings({ calendar: "lunar", timezone: 7 })).toEqual(
      DEFAULT_DATE_SETTINGS,
    );
  });
});

describe("todayIso", () => {
  test("is the date in the given zone, not the machine's", () => {
    // 18:30 UTC on 13 April is 00:15 on 14 April in Nepal.
    const now = new Date("2026-04-13T18:30:00Z");
    expect(todayIso("Asia/Kathmandu", now)).toBe("2026-04-14");
    expect(todayIso("UTC", now)).toBe("2026-04-13");
  });
});

describe("formatDateTime", () => {
  test("shows the date and time in the institution's zone", () => {
    expect(formatDateTime("2026-12-17T08:20:00Z", nepal)).toBe(
      "2 Poush 2083, 14:05",
    );
    // Past midnight in Nepal while still the 13th in UTC.
    expect(formatDateTime("2026-04-13T18:30:00Z", nepal)).toBe(
      "1 Baisakh 2083, 00:15",
    );
  });

  test("gives back an unreadable timestamp unchanged", () => {
    expect(formatDateTime("not a time", nepal)).toBe("not a time");
  });
});

describe("dateLeaf", () => {
  test("splits a date in Bikram Sambat, with the AD date beside it", () => {
    expect(dateLeaf("2026-12-17", "bs")).toEqual({
      month: "Poush",
      day: "2",
      weekdayAndYear: "Thursday · 2083",
      other: "17 Dec 2026",
    });
  });

  test("splits a date in AD, with the BS date beside it", () => {
    expect(dateLeaf("2026-12-17", "ad")).toEqual({
      month: "December",
      day: "17",
      weekdayAndYear: "Thursday · 2026",
      other: "2 Poush 2083 BS",
    });
  });
});

describe("daysBetween", () => {
  test("counts whole days either way, across months and leap days", () => {
    expect(daysBetween("2026-12-17", "2026-12-17")).toBe(0);
    expect(daysBetween("2026-12-17", "2027-01-01")).toBe(15);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysBetween("2027-01-01", "2026-12-17")).toBe(-15);
  });
});
