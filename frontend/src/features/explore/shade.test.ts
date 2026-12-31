import { expect, test } from "vitest";

import { shade } from "./shade";

test("parts without genes are darkest, and the densest part is lightest", () => {
  expect(shade([0, 25, 100], 100)).toBe("linear-gradient(to bottom,#2c2c2c,#929292,#f8f8f8)");
});
