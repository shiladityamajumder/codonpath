/** The shape of DNA as biologists measure it: it turns to the right, about once every 10.5 pairs. */

export const PAIRS_PER_TURN = 10.5;
export const PARTNER: Record<string, string> = { A: "T", C: "G", G: "C", T: "A" };
/** The two strands are not opposite each other. That leaves one wide and one narrow groove. */
const GROOVE = (145 / 180) * Math.PI;

export type Strand = 0 | 1;

/**
 * Where a strand is at one pair, seen from the side with the axis from left to right.
 * `up` and `near` go from -1 to 1. A positive `near` is on the visitor's side.
 */
export function pointOn(strand: Strand, pair: number, turned: number) {
  const angle = (pair / PAIRS_PER_TURN) * 2 * Math.PI + strand * GROOVE + turned;
  return { up: Math.cos(angle), near: Math.sin(angle) };
}

/** How far to turn so that this pair's first letter faces the visitor. */
export function turnToFace(pair: number): number {
  return Math.PI / 2 - (pair / PAIRS_PER_TURN) * 2 * Math.PI;
}

/** Turning by this much looks as if the strand moved sideways by one pair. */
export const TURN_PER_PAIR = (2 * Math.PI) / PAIRS_PER_TURN;

/** The first pair to draw, so that the changed pair is in view on every screen. */
export function firstPair(changed: number, visible: number, total: number): number {
  if (visible >= total) return (total - visible) / 2;
  return Math.min(Math.max(0, changed - Math.floor(visible * 0.55)), total - visible);
}

/** How far a pair has come apart, from 0 to 1, when the copying has reached the pair `fork`. */
export function openness(pair: number, fork: number): number {
  const passed = Math.min(Math.max((fork - pair) / 6, 0), 1);
  return passed * passed * (3 - 2 * passed);
}
