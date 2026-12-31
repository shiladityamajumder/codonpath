import { expect, test } from "vitest";

import { translate } from "@/lib/science/genetic-code";
import { alignCodons } from "./align";

const codons = (text: string) =>
  text.split(" ").map((letters) => ({ letters, aminoAcid: translate(letters) }));

function draw(before: string, after: string, lengths: [number, number | null], shifted = false) {
  const reading = {
    firstCodon: 1,
    before: codons(before),
    after: codons(after),
    lengthBefore: lengths[0],
    lengthAfter: lengths[1],
  };
  return alignCodons(reading, shifted).map(({ before, after, changed }) =>
    changed ? `${before?.letters ?? "-"}>${after?.letters ?? "-"}` : before?.letters,
  );
}

test("a swapped letter changes one column (HBB p.Glu7Val)", () => {
  expect(draw("CCT GAG GAG AAG", "CCT GTG GAG AAG", [147, 147])).toEqual([
    "CCT",
    "GAG>GTG",
    "GAG",
    "AAG",
  ]);
});

test("a deletion leaves a gap and then joins again (CFTR p.Phe508del)", () => {
  expect(draw("ATC ATC TTT GGT GTT TCC", "ATC ATT GGT GTT TCC", [1480, 1479])).toEqual([
    "ATC",
    "ATC>ATT",
    "TTT>-",
    "GGT",
    "GTT",
    "TCC",
  ]);
});

test("an insertion joins again, without codons that fall outside the window", () => {
  expect(draw("GGC TTA TGC CTT CTC", "GGC TTA TTA TGC CTT", [1480, 1481])).toEqual([
    "GGC",
    "TTA",
    "->TTA",
    "TGC",
    "CTT",
  ]);
});

test("a shifted frame never joins again (BRCA1 p.Glu23fs)", () => {
  const drawn = draw("TTA GAG TGT CCC", "TTA GTG TCC CCC", [1863, 38], true);
  expect(drawn).toEqual(["TTA", "GAG>GTG", "TGT>TCC", "CCC>CCC"]);
});

test("nothing follows an early stop (CFTR p.Gln2Ter)", () => {
  expect(draw("ATG CAG AGG", "ATG TAG", [1480, 1])).toEqual(["ATG", "CAG>TAG", "AGG>-"]);
});

test("an unknown new length keeps the lines apart (TP53 p.Ter394Cys)", () => {
  expect(draw("GAC TGA", "GAC TGT", [393, null])).toEqual(["GAC", "TGA>TGT"]);
});
