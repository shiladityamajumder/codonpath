import type { VariantEffect } from "@/lib/api/client";

/** The letters around a swapped letter, before and after. Null for every other kind of change. */
export function findSwap(effect: VariantEffect) {
  const { reading, readingRef, readingAlt } = effect;
  if (!reading || readingRef.length !== 1 || readingAlt.length !== 1) return null;
  const [usual, variant] = [reading.before, reading.after].map((codons) =>
    codons.map(({ letters }) => letters).join(""),
  );
  const length = Math.min(usual.length, variant.length);
  const places = Array.from({ length }, (_, index) => index).filter(
    (index) => usual[index] !== variant[index],
  );
  if (places.length !== 1) return null;
  const [changed] = places;
  if (usual[changed] !== readingRef || variant[changed] !== readingAlt) return null;
  // A new stop signal ends the variant's codons, but its DNA goes on as before.
  return {
    usual,
    variant: usual.slice(0, changed) + readingAlt + usual.slice(changed + 1),
    changed,
  };
}
