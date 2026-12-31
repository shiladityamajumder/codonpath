import { expect, test } from "vitest";

import { chanceOf, childrenOf, type Copies } from "./family";

const chances = (first: Copies, second: Copies) => {
  const children = childrenOf(first, second);
  return ([2, 1, 0] as const).map((copies) => chanceOf(children, copies));
};

test.each([
  [1, 1, ["1 in 4", "1 in 2", "1 in 4"]],
  [1, 0, ["None", "1 in 2", "1 in 2"]],
  [2, 0, ["None", "Every child", "None"]],
  [2, 1, ["1 in 2", "1 in 2", "None"]],
  [2, 2, ["Every child", "None", "None"]],
  [0, 0, ["None", "None", "Every child"]],
] as const)("parents with %i and %i sickle copies", (first, second, expected) => {
  expect(chances(first, second)).toEqual(expected);
  expect(chances(second, first)).toEqual(expected);
});
