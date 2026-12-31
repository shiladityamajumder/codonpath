import { describe, expect, it } from "vitest";

import { firstPair, openness, PAIRS_PER_TURN, pointOn, turnToFace } from "./helix";

describe("pointOn", () => {
  it("turns to the right: the strand on our side goes down from left to right", () => {
    const pairs = Array.from({ length: 60 }, (_, index) => index / 4);
    const near = pairs.filter((pair) => pointOn(0, pair, 0).near > 0.1);

    expect(near.length).toBeGreaterThan(10);
    for (const pair of near) {
      expect(pointOn(0, pair + 0.01, 0).up).toBeLessThan(pointOn(0, pair, 0).up);
    }
  });

  it("is back where it started after one turn", () => {
    expect(pointOn(1, 3 + PAIRS_PER_TURN, 0.4).up).toBeCloseTo(pointOn(1, 3, 0.4).up);
  });
});

describe("turnToFace", () => {
  it("brings the first letter of a pair to the front, with its partner behind", () => {
    expect(pointOn(0, 19, turnToFace(19)).near).toBeCloseTo(1);
    expect(pointOn(1, 19, turnToFace(19)).near).toBeLessThan(0);
  });
});

describe("firstPair", () => {
  it.each([10, 15, 30, 60, 120])("keeps the changed pair in view with %i pairs", (visible) => {
    const first = firstPair(19, visible, 92);
    expect(19 - first).toBeGreaterThanOrEqual(0);
    expect(19 - first).toBeLessThan(visible);
  });

  it("puts a short piece in the middle, and never runs past the end of a longer one", () => {
    expect(firstPair(10, 31, 21)).toBe(-5);
    expect(firstPair(20, 15, 21)).toBe(6);
  });
});

describe("openness", () => {
  it("opens the pairs one after another, and keeps those ahead closed", () => {
    const opened = Array.from({ length: 20 }, (_, pair) => openness(pair, 10));
    expect(opened.slice(0, 5)).toEqual([1, 1, 1, 1, 1]);
    expect(opened.slice(10)).toEqual(Array(10).fill(0));
    expect([...opened].sort((a, b) => b - a)).toEqual(opened);
  });
});
