import { expect, test } from "bun:test";
import {
  latePolicySentence,
  penalisedScore,
  pointsLabel,
  pointsText,
  roundScore,
  scoreText,
} from "./rules";

test("latePolicySentence", () => {
  expect(latePolicySentence("none", null, null)).toBe(
    "Not accepted after the due time",
  );
  expect(latePolicySentence("accept", null, null)).toBe(
    "Accepted and marked late",
  );
  expect(latePolicySentence("accept", null, "5 Poush 2083, 10:00")).toBe(
    "Accepted and marked late, until 5 Poush 2083, 10:00",
  );
  expect(latePolicySentence("penalty", 10, null)).toBe(
    "Accepted with 10% off the score",
  );
  expect(latePolicySentence("penalty", 10, "x")).toBe(
    "Accepted with 10% off the score, until x",
  );
});

test("pointsText", () => {
  expect(pointsText(null)).toBe("Not scored");
  expect(pointsText(20)).toBe("20");
});

test("pointsLabel", () => {
  expect(pointsLabel(null)).toBe("Not scored");
  expect(pointsLabel(1)).toBe("1 point");
  expect(pointsLabel(20)).toBe("20 points");
});

test("roundScore trims float noise to two decimals", () => {
  expect(roundScore(16.200000000000003)).toBe(16.2);
  expect(roundScore(7.25)).toBe(7.25);
});

test("scoreText shows the points when there are some", () => {
  expect(scoreText(16.2, 20)).toBe("16.2 / 20");
  expect(scoreText(16, 20)).toBe("16 / 20");
  expect(scoreText(16.2, null)).toBe("16.2");
});

test("penalisedScore takes the percent off, rounded", () => {
  expect(penalisedScore(18, 10)).toBe(16.2);
  expect(penalisedScore(15, 33)).toBe(10.05);
  expect(penalisedScore(18, null)).toBe(18);
  expect(penalisedScore(18, 0)).toBe(18);
  expect(penalisedScore(0, 50)).toBe(0);
});

test("penalisedScore matches the API's rounding (half up, in hundredths)", () => {
  expect(penalisedScore(18, 10)).toBe(16.2);
  expect(penalisedScore(8.5, 5)).toBe(8.08);
  expect(penalisedScore(2.3, 5)).toBe(2.19);
  expect(penalisedScore(4.1, 5)).toBe(3.9);
  expect(penalisedScore(1.5, 15)).toBe(1.28);
  expect(penalisedScore(18, null)).toBe(18);
});
