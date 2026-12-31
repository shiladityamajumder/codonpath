const DARKEST = 44;
const LIGHTEST = 248;

/**
 * Greys along a chromosome: the lighter, the more genes begin there. The square root keeps the
 * parts with few genes apart, because a few parts have far more than all others.
 */
export function shade(genesPerPart: number[], densest: number, direction = "to bottom"): string {
  const greys = genesPerPart.map((genes) => {
    const share = Math.sqrt(genes / densest);
    const level = Math.round(DARKEST + (LIGHTEST - DARKEST) * share).toString(16);
    return `#${level.repeat(3)}`;
  });
  return `linear-gradient(${direction},${greys.join()})`;
}
