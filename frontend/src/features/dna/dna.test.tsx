import { fireEvent, render, screen } from "@testing-library/react";
import { existsSync } from "node:fs";
import { expect, it } from "vitest";

import { modelUrlOf, MOLECULES } from "./molecules";
import { describe as describeCodon, PROTEIN_LENGTH, READ, readStart } from "./reading";
import { ReadingMachine } from "./reading-machine";

it("reads HBB as UniProt lists it, and changes only the sickle cell letter", () => {
  const usual = readStart(false).slice(0, READ);
  const sickle = readStart(true).slice(0, READ);

  // The first 12 amino acids of P68871: MVHLTPEEKSAV.
  expect(usual.map(({ short }) => short).join(" ")).toBe(
    "Met Val His Leu Thr Pro Glu Glu Lys Ser Ala Val",
  );
  expect(PROTEIN_LENGTH).toBe(147);
  expect(usual.map(({ rna }) => rna).join("")).not.toContain("T");
  expect(sickle.flatMap(({ rna }, index) => (rna === usual[index].rna ? [] : [index]))).toEqual([
    6,
  ]);
  expect(sickle[6]).toMatchObject({ rna: "GUG", short: "Val", isChanged: true });
  expect(describeCodon(sickle[6], 6)).toMatch(/valine, not glutamate/);
});

it("goes through the codons with the buttons and stops at both ends", () => {
  render(<ReadingMachine />);
  const button = (name: string) => screen.getByRole("button", { name });

  expect(button("Back")).toBeDisabled();
  for (let step = 1; step < READ; step++) fireEvent.click(button("Next"));
  expect(button("Next")).toBeDisabled();
  expect(screen.getByText(/after 147 amino acids/)).toBeVisible();
});

it("gives every part of a structure its own chains", () => {
  for (const { parts } of MOLECULES) {
    const chains = parts.flatMap((part) => part.chains);
    expect(new Set(chains).size).toBe(chains.length);
  }
});

it("has the file of every structure", () => {
  for (const molecule of MOLECULES) {
    expect(existsSync(`public${modelUrlOf(molecule)}`), molecule.id).toBe(true);
  }
});
