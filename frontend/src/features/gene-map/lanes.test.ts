import { expect, test } from "vitest";

import { drawLanes } from "./lanes";

const MAP = {
  proteinLength: 1200,
  consequences: ["missense_variant"],
  classifications: ["pathogenic", "uncertain", "benign", "conflicting", "other"],
  points: [
    [1, 0, 0, 1, 2],
    [10, 0, 0, 2, 3],
    [11, 0, 0, 2, 1],
    [1200, 0, 2, 1, 4],
    [5, 0, -1, -1, 9],
  ] as [number, number, number, number, number][],
  total: 25,
  byConsequence: { missense_variant: 25 },
  byClassification: { pathogenic: 12, benign: 4, none: 9 },
  sources: [],
};

test("counts variants per stretch and keeps every amino acid in exactly one", () => {
  const { stretches, lanes } = drawLanes(MAP);

  expect(stretches).toHaveLength(120);
  expect(stretches[0]).toEqual({ from: 1, to: 10 });
  expect(stretches.at(-1)).toEqual({ from: 1191, to: 1200 });
  expect(stretches.every((part, i) => i === 0 || part.from === stretches[i - 1].to + 1)).toBe(true);

  const [pathogenic, benign] = lanes;
  expect(pathogenic).toMatchObject({ group: "pathogenic", total: 12, highest: 5 });
  expect(pathogenic.counts.slice(0, 3)).toEqual([5, 1, 0]);
  expect(benign.counts.at(-1)).toBe(4);
  expect(lanes).toHaveLength(2);
});

test("a short protein gets one stretch per amino acid", () => {
  const { stretches } = drawLanes({ ...MAP, proteinLength: 30, points: [] });
  expect(stretches).toHaveLength(30);
  expect(stretches[29]).toEqual({ from: 30, to: 30 });
});

test("all stretches have the same size, except for what is left at the end", () => {
  const { stretches } = drawLanes({ ...MAP, proteinLength: 147, points: [] });
  const sizes = stretches.map(({ from, to }) => to - from + 1);
  expect(new Set(sizes.slice(0, -1))).toEqual(new Set([2]));
  expect(sizes.reduce((sum, size) => sum + size)).toBe(147);
});

test("a gene without a protein has totals but no drawing", () => {
  const { stretches, lanes, total } = drawLanes({ ...MAP, proteinLength: null, points: [] });
  expect(stretches).toEqual([]);
  expect(lanes[0].counts).toEqual([]);
  expect(total).toBe(25);
});
