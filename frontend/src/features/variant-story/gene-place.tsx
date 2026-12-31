import type { VariantEffect } from "@/lib/api/client";

/** For changes that aren't in the protein: where in the gene the letter sits. Not to scale. */
export function GenePlace({ effect }: { effect: VariantEffect }) {
  const { place, consequence, readingRef, readingAlt, hgvsC } = effect;
  if (!place) return null;
  const { region, number, exonCount } = place;
  const change = `${shorten(readingRef)} → ${shorten(readingAlt)}`;
  const after = consequence === "downstream_gene_variant" || consequence === "3_prime_UTR_variant";

  const boxes =
    region === "intron" && number
      ? [`Exon ${number}`, `Exon ${number + 1}`]
      : region === "exon" && number
        ? [`Exon ${number}`]
        : [after ? `Exon ${exonCount}` : "Exon 1"];
  const markLeft = region === "outside" ? (after ? "88%" : "12%") : "50%";
  // Near an edge, the labels grow away from it.
  const labelSide = region !== "outside" ? "" : after ? "right-0" : "left-0";
  const boxStyle =
    region === "intron" ? "w-[24%]" : region === "exon" ? "mx-auto w-[64%]" : "w-[50%]";
  const align =
    region === "outside" ? (after ? "justify-start" : "justify-end") : "justify-between";

  return (
    <div className="relative flex h-72 items-center sm:h-80" aria-hidden>
      <div className="absolute inset-x-0 h-0.5 bg-[#8b8b87]" />
      <div className={`relative flex w-full ${align}`}>
        {boxes.map((label) => (
          <div key={label} className={`${boxStyle} relative`}>
            <div className="h-14 rounded-xs bg-[#8b8b87]" />
            <p className="absolute mt-3 text-teal-light">{label}</p>
          </div>
        ))}
      </div>
      <div
        className="absolute flex h-full w-1 -translate-x-1/2 flex-col items-center"
        style={{ left: markLeft }}
      >
        <p
          className={`absolute top-[16%] ${labelSide} animate-rise font-mono text-lg whitespace-nowrap text-crimson-light sm:text-2xl`}
        >
          {change}
        </p>
        <span className="absolute top-1/2 h-22 w-1 -translate-y-1/2 bg-crimson ring-2 ring-night" />
        <p
          className={`absolute bottom-[16%] ${labelSide} font-mono text-sm whitespace-nowrap text-on-night-soft`}
        >
          {hgvsC}
        </p>
      </div>
      <p className="absolute right-0 bottom-0 text-sm text-on-night-soft">Not to scale</p>
    </div>
  );
}

const shorten = (letters: string) =>
  letters === "" ? "–" : letters.length > 6 ? `${letters.length} letters` : letters;
