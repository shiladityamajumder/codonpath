import { describe, expect, it } from "vitest";

import type { VariantEffect } from "@/lib/api/client";
import { describeMark } from "./variant-mark";

/** The amino acids of the reading window, before and after the change. */
function effect(
  consequence: VariantEffect["consequence"],
  proteinPosition: number | null,
  length: number,
  more: { hgvsP?: string; first?: number; before?: string; lengthAfter?: number } = {},
) {
  const { hgvsP = null, first, before = "", lengthAfter = null } = more;
  const codons = [...before].map((aminoAcid) => ({ letters: "NNN", aminoAcid }));
  return {
    consequence,
    proteinPosition,
    hgvsP,
    protein: { length },
    reading: first
      ? { firstCodon: first, before: codons, after: [], lengthBefore: length, lengthAfter }
      : null,
  } as unknown as VariantEffect;
}

describe("describeMark", () => {
  it("marks the replaced amino acid of the sickle cell variant", () => {
    const { mark } = describeMark(
      effect("missense_variant", 7, 147, { first: 4, before: "LTPEEKS" }),
    );
    expect(mark).toEqual({ from: 7, to: 7, expected: "Glu" });
  });

  it("marks everything after an early stop", () => {
    const { mark, text } = describeMark(
      effect("stop_gained", 542, 1480, { first: 540, before: "VTGQ", lengthAfter: 541 }),
    );
    expect(mark).toEqual({ from: 542, to: 1480, expected: "Gly" });
    expect(text).toContain("939 amino acids, from 542 to the end");
  });

  it("marks everything after a shifted frame", () => {
    expect(describeMark(effect("frameshift_variant", 213, 844)).mark).toMatchObject({
      from: 213,
      to: 844,
    });
  });

  it("marks the one amino acid removed in CFTR", () => {
    const { mark, text } = describeMark(
      effect("inframe_deletion", 508, 1480, {
        hgvsP: "p.Phe508del",
        first: 504,
        before: "ENIIFGVS",
        lengthAfter: 1479,
      }),
    );
    expect(mark).toEqual({ from: 508, to: 508, expected: "Phe" });
    expect(text).toBe("Amino acid 508 is marked. It would be removed.");
  });

  it("marks a longer removed part, with or without a name", () => {
    const named = effect("inframe_deletion", 746, 1210, { hgvsP: "p.Glu746_Ala750del" });
    expect(describeMark(named).mark).toMatchObject({ from: 746, to: 750 });
    expect(describeMark(named).text).toBe("The marked part (746 to 750) would be removed.");
    const unnamed = effect("inframe_deletion", 746, 1210, {
      first: 744,
      before: "IKELREA",
      lengthAfter: 1205,
    });
    expect(describeMark(unnamed).mark).toEqual({ from: 746, to: 750, expected: "Glu" });
  });

  it("marks both amino acids that are exchanged for one", () => {
    const change = effect("inframe_indel", 1528, 2045, { hgvsP: "p.Gln1528_Arg1529delinsHis" });
    expect(describeMark(change).mark).toMatchObject({ from: 1528, to: 1529 });
  });

  it("marks the last amino acid when the stop signal is lost", () => {
    expect(describeMark(effect("stop_lost", 341, 340)).mark).toEqual({
      from: 340,
      to: 340,
      expected: null,
    });
  });

  it("marks nothing when the change does not touch an amino acid", () => {
    for (const change of [
      effect("3_prime_UTR_variant", 1817, 1816),
      effect("5_prime_UTR_variant", 1, 300),
      effect("intron_variant", null, 300),
      effect("synonymous_variant", 301, 300),
      effect("splice_donor_variant", 301, 300),
    ]) {
      expect(describeMark(change).mark).toBeNull();
    }
  });
});
