import { expect, test } from "vitest";

import { CHROMOSOMES, LETTERS, pageNumbers, readName, readPage } from "./lists";

test.each([
  [1, 1, [1]],
  [2, 3, [1, 2, 3]],
  [1, 26, [1, 2, "gap", 26]],
  [4, 26, [1, 2, 3, 4, 5, "gap", 26]],
  [13, 26, [1, "gap", 12, 13, 14, "gap", 26]],
  [26, 26, [1, "gap", 25, 26]],
])("page %i of %i", (page, count, expected) => {
  expect(pageNumbers(page, count)).toEqual(expected);
});

test("reads addresses in any case, and refuses unknown ones", () => {
  expect(readName(LETTERS, "a")).toBe("A");
  expect(readName(LETTERS, "OTHER")).toBe("other");
  expect(readName(CHROMOSOMES, "x")).toBe("X");
  expect(readName(CHROMOSOMES, "23")).toBeUndefined();
});

test.each([
  ["3", 3],
  [undefined, 1],
  ["0", 1],
  ["1.5", 1],
  ["abc", 1],
  [["2", "3"], 1],
])("reads the page number %s", (value, expected) => {
  expect(readPage(value)).toBe(expected);
});
