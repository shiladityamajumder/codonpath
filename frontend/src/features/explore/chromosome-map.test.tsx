import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { ChromosomeMap } from "./chromosome-map";

const gene = (symbol: string) => ({ symbol, name: symbol, start: 5, pathogenicCount: 3 });
const CHROMOSOMES = [
  { name: "7", length: 100, geneCount: 885, genesPerPart: [1, 4], topGenes: [gene("CFTR")] },
  { name: "11", length: 80, geneCount: 1272, genesPerPart: [9, 2], topGenes: [gene("HBB")] },
];

test("shows the genes of the chosen chromosome", async () => {
  render(<ChromosomeMap chromosomes={CHROMOSOMES} first="11" />);
  expect(screen.getByRole("link", { name: /HBB/ })).toHaveAttribute("href", "/gene/HBB");

  await userEvent.click(screen.getByRole("button", { name: "Chromosome 7, 885 genes" }));

  expect(screen.getByRole("heading", { name: "Chromosome 7" })).toBeVisible();
  expect(screen.queryByRole("link", { name: /HBB/ })).toBeNull();
  expect(screen.getByRole("link", { name: /CFTR/ })).toBeVisible();
  expect(screen.getByRole("link", { name: /See all 885 genes/ })).toHaveAttribute(
    "href",
    "/explore/chromosomes/7",
  );
});
