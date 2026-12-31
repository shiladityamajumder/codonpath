import { expect, test } from "vitest";

import { linePaths } from "./path-line";

const AT = { top: 0, middle: 50, bottom: 100 };
const codon = (aminoAcid: string) => ({ letters: "GAG", aminoAcid });
const columns = (...changed: boolean[]) =>
  changed.map((isChanged) => ({ changed: isChanged, after: codon("E") }));

/** The heights that a path reaches, without the bends in between. */
const heights = (path: string) => [...path.matchAll(/ (\d+(?:\.\d+)?)(?=H|$)/g)].map((m) => +m[1]);

test("the lines split at the change and meet again", () => {
  const { usual, variant } = linePaths(columns(false, false, true, false), AT);

  expect(heights(usual)).toEqual([49.13, 0, 49.13]);
  expect(heights(variant)).toEqual([50.87, 100, 50.87]);
});

test("the lines stay apart when nothing after the change is the same", () => {
  const { usual, variant } = linePaths(columns(false, true, true), AT, 10);

  expect(heights(usual)).toEqual([49.13, 0]);
  expect(variant).toMatch(/H30$/);
});

test("the variant ends at an early stop signal", () => {
  const stopped = [
    { changed: false, after: codon("E") },
    { changed: true, after: codon("*") },
    { changed: true, after: null },
  ];

  expect(linePaths(stopped, AT).variant).toMatch(/H1\.5$/);
  expect(linePaths(stopped, AT).usual).toMatch(/H3$/);
});
