import { expect, test } from "vitest";

import type { Consequence, VariantEffect } from "@/lib/api/client";
import { translate } from "@/lib/science/genetic-code";
import { stepsFor } from "./steps";
import { CONSEQUENCES, explain } from "./wording";

const codons = (text: string) =>
  text.split(" ").map((letters) => ({ letters, aminoAcid: translate(letters) }));

function effect(consequence: Consequence, fields: Partial<VariantEffect> = {}): VariantEffect {
  return {
    geneSymbol: "GENE",
    geneName: "a gene",
    transcriptId: "NM_1.1",
    maneStatus: "select",
    strand: 1,
    consequence,
    hgvsC: "c.1A>T",
    hgvsP: null,
    proteinPosition: null,
    proteinChangeCheck: "matches",
    readingRef: "A",
    readingAlt: "T",
    place: { region: "exon", number: 1, exonCount: 3 },
    reading: null,
    substitution: null,
    protein: null,
    ...fields,
  };
}

const reading = (
  before: string,
  after: string,
  lengthBefore: number,
  lengthAfter: number | null,
) => ({
  firstCodon: 1,
  before: codons(before),
  after: codons(after),
  lengthBefore,
  lengthAfter,
});

test("every kind of change gets a title, an explanation and no judgement", () => {
  for (const consequence of Object.keys(CONSEQUENCES) as Consequence[]) {
    const { title, detail } = explain(effect(consequence));
    expect(title.length, consequence).toBeGreaterThan(10);
    expect(detail.length, consequence).toBeGreaterThan(20);
    expect(`${title} ${detail}`).not.toMatch(/undefined|null|NaN|harm|disease|dangerous|\s{2}/);
  }
});

test("an early stop says how long the protein would be (CFTR p.Gln2Ter)", () => {
  const { detail } = explain(
    effect("stop_gained", { proteinPosition: 2, reading: reading("ATG CAG", "ATG TAG", 1480, 1) }),
  );
  expect(detail).toBe(
    "This change creates a stop signal at position 2. The protein would end after 1 amino acid instead of 1,480.",
  );
});

test("a silent change names the shared amino acid (TP53 p.Glu2=)", () => {
  const silent = effect("synonymous_variant", {
    proteinPosition: 2,
    reading: reading("ATG GAG GAG", "ATG GAA GAG", 393, 393),
  });
  expect(explain(silent).detail).toMatch(/^GAG and GAA both stand for glutamate\./);
});

test("counts lost amino acids", () => {
  const lost = (after: number) =>
    explain(effect("inframe_deletion", { reading: reading("ATC TTT", "ATT", 1480, after) })).title;
  expect(lost(1479)).toBe("One amino acid goes missing");
  expect(lost(1477)).toBe("3 amino acids go missing");
});

test("admits when the new length can't be known", () => {
  const shifted = effect("frameshift_variant", {
    proteinPosition: 390,
    reading: reading("GAC TGA", "GAC GAT", 393, null),
  });
  expect(explain(shifted).detail).toMatch(/We can’t say where the protein would end\.$/);
});

test("the story has four steps in the protein, one outside it, and none without a place", () => {
  const inside = effect("missense_variant", { reading: reading("GAG", "GTG", 147, 147) });
  expect(stepsFor(inside).map(({ name }) => name)).toEqual([
    "DNA",
    "Codons",
    "Amino acids",
    "Protein",
  ]);
  expect(stepsFor(inside)[0].text).toMatch(/^One letter changes from A to T in GENE\./);
  expect(stepsFor(effect("intron_variant")).map(({ name }) => name)).toEqual(["Place"]);
  expect(stepsFor(effect("intron_variant", { place: null }))).toEqual([]);
});

test("says that lines which meet again don't prove a change harmless", () => {
  const story = (after: string, lengthAfter: number, consequence: Consequence) =>
    stepsFor(effect(consequence, { reading: reading("GAG GAG", after, 147, lengthAfter) }))[2].text;
  expect(story("GTG GAG", 147, "missense_variant")).toMatch(/doesn’t mean the change is harmless/);
  expect(story("GAA GAG", 147, "synonymous_variant")).toMatch(
    /doesn’t mean the change is harmless/,
  );
  expect(story("TAG", 0, "stop_gained")).not.toMatch(/meet again/);
});
