import { expect, test } from "vitest";

import { splitCodons, translate } from "@/lib/science/genetic-code";
import { FIRST_EXON_LENGTH, HBB_CODING_SEQUENCE, hbbVariantId, SICKLE_CELL_LETTER } from "./hbb";

// UniProt P68871, release 2026_04.
const HBB_PROTEIN =
  "MVHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQRFFESFGDLSTPDAVMGNPKVKAHGKKVLGAFSDGLAHLDNLKGTFATLSELHCDKLHVDPENFRLLGNVLVCVLAHHFGKEFTPPVQAAYQKVVAGVANALAHKYH";

test("the gene's letters give the protein that UniProt lists", () => {
  expect(splitCodons(HBB_CODING_SEQUENCE).map(translate).join("")).toBe(`${HBB_PROTEIN}*`);
});

test("a changed letter gets the ID that the API uses, in each exon", () => {
  expect(hbbVariantId(19, "T")).toBe("11-5227002-T-A"); // c.20A>T, sickle cell
  expect(hbbVariantId(78, "A")).toBe("11-5226943-C-T"); // c.79G>A, hemoglobin E
  expect(hbbVariantId(117, "T")).toBe("11-5226774-G-A"); // c.118C>T
  expect(hbbVariantId(363, "C")).toBe("11-5225678-C-G"); // c.364G>C, hemoglobin D
});

test("knows the sickle cell letter, which lies in the first exon", () => {
  expect(HBB_CODING_SEQUENCE[SICKLE_CELL_LETTER]).toBe("A");
  expect(hbbVariantId(SICKLE_CELL_LETTER, "T")).toBe("11-5227002-T-A");
  expect(FIRST_EXON_LENGTH).toBe(92);
});
