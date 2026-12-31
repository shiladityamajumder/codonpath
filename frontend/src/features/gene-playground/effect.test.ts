import { expect, test } from "vitest";

import { splitCodons } from "@/lib/science/genetic-code";
import { describeEdit } from "./effect";
import { HBB_CODING_SEQUENCE } from "./hbb";

const CODONS = splitCodons(HBB_CODING_SEQUENCE);
const edit = (codon: number, place: number, letter: string) =>
  describeEdit(CODONS, { codon, place, letter });

test("describes the sickle cell change", () => {
  expect(edit(7, 1, "T")).toMatchObject({
    before: "GAG",
    after: "GTG",
    names: { from: "Glutamate", to: "Valine" },
    sentence: "This is the change behind sickle cell disease.",
  });
});

test.each([
  [7, 0, "G", /usual letter/],
  [7, 2, "A", /Both codes stand for glutamate/],
  [7, 0, "T", /end after 6 of 147 amino acids/],
  [7, 0, "A", /Amino acid 7 of 147 is replaced/],
  [1, 0, "C", /start signal is lost/],
  [148, 0, "C", /stop signal is lost/],
  [148, 2, "G", /Still a stop signal/],
])("codon %i, letter %i to %s", (codon, place, letter, sentence) => {
  expect(edit(codon, place, letter).sentence).toMatch(sentence);
});
