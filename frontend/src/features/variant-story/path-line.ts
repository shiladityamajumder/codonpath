import type { CodonInfo } from "@/lib/api/client";
import type { Column } from "./align";

type Heights = { top: number; middle: number; bottom: number };

/**
 * The two lines of the drawing, as SVG paths. They run together, and split where the codons
 * differ: the usual gene goes to the top, the variant to the bottom.
 * One codon is `width` wide.
 */
export function linePaths(columns: Pick<Column, "changed" | "after">[], at: Heights, width = 1) {
  const splitAt = columns.findIndex(({ changed }) => changed);
  const splitEnd = columns.findLastIndex(({ changed }) => changed) + 1;
  const lastAfter = columns.findLastIndex(({ after }) => after !== null);
  const stops = columns[lastAfter]?.after?.aminoAcid === "*";

  function path(y: number, end = columns.length): string {
    // The two lines run side by side, not on top of each other.
    const aside = (at.bottom - at.top) * 0.0087;
    const middle = y < at.middle ? at.middle - aside : at.middle + aside;
    const curve = (x: number, from: number, to: number) =>
      `C${x * width} ${from} ${x * width} ${to} ${(x + 0.5) * width} ${to}`;
    if (splitAt < 0) return `M0 ${middle}H${columns.length * width}`;
    const away = `M0 ${middle}H${Math.max(0, splitAt - 0.5) * width}${curve(splitAt, middle, y)}`;
    if (splitEnd >= columns.length || end < columns.length) return `${away}H${end * width}`;
    return `${away}H${(splitEnd - 0.5) * width}${curve(splitEnd, y, middle)}H${columns.length * width}`;
  }

  return { usual: path(at.top), variant: path(at.bottom, stops ? lastAfter + 0.5 : undefined) };
}

/** Where two codons differ, counted from 0. */
export function differingLetter(before: CodonInfo, after: CodonInfo): number {
  return [...before.letters].findIndex((letter, place) => letter !== after.letters[place]);
}
