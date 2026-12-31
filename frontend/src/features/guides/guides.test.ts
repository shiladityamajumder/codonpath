import { existsSync } from "node:fs";
import { expect, test } from "vitest";

import { translate } from "@/lib/science/genetic-code";
import { BRCA1_START, readWithout } from "./brca1/reading";
import { QUESTIONS as BRCA1 } from "./brca1/content";
import { QUESTIONS as CYSTIC_FIBROSIS } from "./cystic-fibrosis/content";
import { GUIDES } from "./guides";
import { QUESTIONS as MILK } from "./milk/content";
import { LACTASE, LETTER, NEIGHBOUR } from "./milk/lactase-map";
import { codonsByAminoAcid } from "./silent-changes/codon-table";
import { QUESTIONS as SILENT } from "./silent-changes/content";
import { ALL_EDITS, count, effectOf } from "./silent-changes/random-changes";
import { countAnswers } from "./uncertain-results/answers";
import { QUESTIONS as UNCERTAIN } from "./uncertain-results/content";

test("every guide in the list has a page", () => {
  for (const { href } of GUIDES) expect(existsSync(`src/app${href}/page.tsx`), href).toBe(true);
});

test("every question has one right answer and a reply for each", () => {
  for (const { text, answers } of [
    ...BRCA1,
    ...CYSTIC_FIBROSIS,
    ...MILK,
    ...SILENT,
    ...UNCERTAIN,
  ]) {
    expect(
      answers.filter(({ isRight }) => isRight),
      text,
    ).toHaveLength(1);
    expect(new Set(answers.map(({ reply }) => reply)).size).toBe(answers.length);
  }
});

test("BRCA1 without two letters stops after 38 amino acids, as in ClinVar's p.Glu23fs", () => {
  expect(BRCA1_START).toHaveLength(180);
  const { codons, stopsAt } = readWithout(2);
  expect(stopsAt).toBe(39);
  expect(codons.slice(0, 7).map(({ letters }) => letters)).toEqual(
    "AAA ATC TTA GTG TCC CAT CTG".split(" "),
  );
  expect(codons.findIndex(({ isNew }) => isNew)).toBe(3);
});

test("taking out three letters keeps the reading in step", () => {
  const usual = readWithout(0).codons.map(({ letters }) => letters);
  const { codons, stopsAt } = readWithout(3);
  expect(stopsAt).toBeNull();
  expect(codons.filter(({ isNew }) => isNew)).toHaveLength(1);
  expect(codons.slice(4, 20).map(({ letters }) => letters)).toEqual(usual.slice(5, 21));
  expect(readWithout(0).codons.some(({ isNew }) => isNew)).toBe(false);
  expect(readWithout(1).stopsAt).not.toBeNull();
});

test("the lactase letter is inside MCM6 and before LCT", () => {
  expect(LETTER).toBeGreaterThan(NEIGHBOUR.start);
  expect(LETTER).toBeLessThan(NEIGHBOUR.end);
  // ClinVar's name for the change is c.-13907C>T.
  expect(LETTER - LACTASE.codingEnd).toBe(13907);
});

test("the code table has all 64 codons", () => {
  const groups = codonsByAminoAcid();
  expect(groups).toHaveLength(21);
  expect(groups.flatMap(({ codons }) => codons)).toHaveLength(64);
  for (const { aminoAcid, codons } of groups)
    for (const codon of codons) expect(translate(codon)).toBe(aminoAcid);
});

test("counts every way to change one letter of HBB", () => {
  const counts = count(ALL_EDITS);
  expect(ALL_EDITS).toHaveLength(444 * 3);
  expect(counts.same + counts.replaced + counts.signal).toBe(444 * 3);
  expect(effectOf({ codon: 7, place: 1, letter: "T" })).toBe("replaced");
  expect(effectOf({ codon: 7, place: 2, letter: "A" })).toBe("same");
  expect(effectOf({ codon: 7, place: 0, letter: "T" })).toBe("signal");
});

test("adds up ClinVar's answers and leaves out variants without one", () => {
  const counts = countAnswers({
    consequences: ["missense_variant", "intron_variant", "frameshift_variant"],
    classifications: ["pathogenic", "uncertain"],
    points: [
      [1, 0, 1, 1, 4],
      [2, 0, 1, 2, 3],
      [2, 0, -1, -1, 9],
      [3, 1, 0, 1, 5],
      [4, 2, 0, 2, 6],
    ],
  });
  expect(counts.missense_variant).toEqual({ uncertain: 7 });
  expect(counts.frameshift_variant).toEqual({ pathogenic: 6 });
});
