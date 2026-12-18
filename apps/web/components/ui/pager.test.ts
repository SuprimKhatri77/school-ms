import { expect, test } from "bun:test";
import { pageWindow } from "./pager";

test("one page shows just that page", () => {
  expect(pageWindow(1, 1)).toEqual([1]);
});

test("two pages show both", () => {
  expect(pageWindow(1, 2)).toEqual([1, 2]);
  expect(pageWindow(2, 2)).toEqual([1, 2]);
});

test("three pages show all without gaps", () => {
  expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
});

test("start of many pages", () => {
  expect(pageWindow(1, 20)).toEqual([1, 2, "gap", 20]);
});

test("middle of many pages", () => {
  expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
});

test("end of many pages", () => {
  expect(pageWindow(20, 20)).toEqual([1, "gap", 19, 20]);
});

test("no gap when the window touches the edge", () => {
  expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, "gap", 20]);
});
