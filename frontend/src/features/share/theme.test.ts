import { expect, test } from "vitest";

import { titleSize } from "./theme";

test("a longer title never gets larger letters", () => {
  const sizes = [1, 26, 27, 48, 49, 90, 91, 300].map((length) => titleSize("a".repeat(length)));

  expect(sizes).toEqual(sizes.toSorted((a, b) => b - a));
  expect(Math.min(...sizes)).toBeGreaterThan(40);
});
