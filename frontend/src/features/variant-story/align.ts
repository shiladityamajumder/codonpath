import type { CodonInfo, Reading } from "@/lib/api/client";

/** One column of the drawing. `before` and `after` are the same codon where nothing changed. */
export type Column = { before: CodonInfo | null; after: CodonInfo | null; changed: boolean };

/**
 * Puts the codons before and after the change side by side.
 *
 * After a small change the two sequences usually become the same again. When the reading frame
 * has shifted they never do, even if two codons happen to look alike.
 */
export function alignCodons(reading: Reading, frameShifted: boolean): Column[] {
  const { before, after, lengthBefore, lengthAfter } = reading;

  let start = 0;
  while (start < before.length && sameLetters(before[start], after[start])) start++;

  const difference = lengthAfter === null ? null : lengthAfter - lengthBefore;
  const rejoinAt =
    frameShifted || difference === null ? null : findRejoin(before, after, start, difference);

  const shared = (codon: CodonInfo) => ({ before: codon, after: codon, changed: false });
  const oldPart = before.slice(start, rejoinAt?.before);
  const newPart = after.slice(start, rejoinAt?.after);
  const middle = Array.from({ length: Math.max(oldPart.length, newPart.length) }, (_, i) => ({
    before: oldPart[i] ?? null,
    after: newPart[i] ?? null,
    changed: true,
  }));

  return [
    ...before.slice(0, start).map(shared),
    ...middle,
    ...(rejoinAt ? before.slice(rejoinAt.before, rejoinAt.end).map(shared) : []),
  ];
}

/** Finds the first codon from which both sequences are the same up to the end of the window. */
function findRejoin(before: CodonInfo[], after: CodonInfo[], start: number, difference: number) {
  for (let i = Math.max(start, start - difference); i < before.length; i++) {
    const overlap = Math.min(before.length - i, after.length - i - difference);
    if (overlap < 1) return null;
    const rest = before.slice(i, i + overlap);
    if (rest.every((codon, j) => sameLetters(codon, after[i + difference + j]))) {
      return { before: i, after: i + difference, end: i + overlap };
    }
  }
  return null;
}

function sameLetters(a: CodonInfo | undefined, b: CodonInfo | undefined): boolean {
  return a !== undefined && a.letters === b?.letters;
}
