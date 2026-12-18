import { expect, test } from "bun:test";
import { latePolicySentence, pointsLabel, pointsText } from "./rules";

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
