/** The addresses of the two full lists: conditions by letter, and genes by chromosome. */

const NUMBERED = Array.from({ length: 22 }, (_, index) => String(index + 1));
export const CHROMOSOMES = [...NUMBERED, "X", "Y"];

/** `other` holds the names that start with a number, such as "3-M syndrome". */
export const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "other"];

export const letterHref = (letter: string) => `/explore/conditions/${letter.toLowerCase()}`;
export const chromosomeHref = (name: string) => `/explore/chromosomes/${name.toLowerCase()}`;

/** Page 1 has the plain address, so that no page has two. */
export const pageHref = (href: string, page: number) =>
  page === 1 ? href : `${href}?page=${page}`;

/** Finds "A" for the address part "a". */
export const readName = (names: string[], text: string) =>
  names.find((name) => name.toLowerCase() === text.toLowerCase());

/** Anything that is not a whole number from 1 counts as the first page. */
export function readPage(value: string | string[] | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}

/** The first, the last and the nearest pages. A gap stands for the pages in between. */
export function pageNumbers(page: number, count: number): (number | "gap")[] {
  const near = [1, page - 1, page, page + 1, count].filter((item) => item >= 1 && item <= count);
  const shown = [...new Set(near)].sort((a, b) => a - b);
  return shown.flatMap((item, index) => {
    const skipped = index === 0 ? 0 : item - shown[index - 1] - 1;
    // A gap of one page takes as much room as the page itself.
    if (skipped === 1) return [item - 1, item];
    return skipped > 1 ? ["gap" as const, item] : [item];
  });
}
