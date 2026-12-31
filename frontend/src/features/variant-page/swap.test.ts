import { expect, it } from "vitest";

import type { VariantEffect } from "@/lib/api/client";
import { findSwap } from "./swap";

const codons = (...letters: string[]) => letters.map((text) => ({ letters: text, aminoAcid: "?" }));
const effect = (ref: string, alt: string, before: string[], after: string[]) =>
  ({
    readingRef: ref,
    readingAlt: alt,
    reading: { firstCodon: 1, before: codons(...before), after: codons(...after) },
  }) as unknown as VariantEffect;

it("finds the swapped letter", () => {
  expect(findSwap(effect("A", "T", ["CCT", "GAG", "AAG"], ["CCT", "GTG", "AAG"]))).toEqual({
    usual: "CCTGAGAAG",
    variant: "CCTGTGAAG",
    changed: 4,
  });
});

it("keeps the DNA after a new stop signal", () => {
  const swap = findSwap(effect("C", "T", ["CCT", "CAG", "AGG"], ["CCT", "TAG"]));
  expect(swap?.variant).toBe("CCTTAGAGG");
});

it("shows nothing for other changes, or when the letters don't fit", () => {
  expect(findSwap(effect("CT", "", ["CCT", "GAG"], ["CGA", "GAA"]))).toBeNull();
  expect(findSwap(effect("G", "T", ["CCT", "GAG"], ["CCT", "GTG"]))).toBeNull();
  expect(findSwap({ ...effect("A", "T", [], []), reading: null })).toBeNull();
});
