import type { CodonInfo } from "@/lib/api/client";
import { AMINO_ACIDS } from "@/lib/science/genetic-code";
import type { Column } from "./align";
import { differingLetter, linePaths } from "./path-line";

/** What the drawing shows. Each step adds one thing to the step before. */
export type Detail = "letters" | "codons" | "amino acids";

type Props = {
  columns: Column[];
  firstCodon: number;
  detail: Detail;
  /** Exactly one letter was swapped, so we can point at that letter. */
  isSwap: boolean;
};

// Heights in percent. Shared codons sit in the middle; the two versions above and below.
const TOP = 24;
const MIDDLE = 50;
const BOTTOM = 76;

/**
 * Two lines through the same stretch of the gene. Grey is the usual gene, crimson the variant.
 * They run together, and split where the codons differ.
 */
export function PathDrawing({ columns, firstCodon, detail, isSwap }: Props) {
  const { usual, variant } = linePaths(columns, { top: TOP, middle: MIDDLE, bottom: BOTTOM });

  return (
    <div className="relative h-72 sm:h-80" aria-hidden>
      <svg
        viewBox={`0 0 ${columns.length} 100`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full animate-draw fill-none"
      >
        <path d={usual} vectorEffect="non-scaling-stroke" className="stroke-[#8b8b87] stroke-3" />
        <path d={variant} vectorEffect="non-scaling-stroke" className="stroke-crimson stroke-3" />
      </svg>

      {columns.map(({ before, after, changed }, index) => {
        const place = { left: `${((index + 0.5) / columns.length) * 100}%` };
        const number = firstCodon + index;
        if (!changed) {
          return (
            <Node
              key={index}
              {...place}
              top={MIDDLE}
              codon={before}
              detail={detail}
              number={number}
            />
          );
        }
        const swapped = isSwap && before && after ? differingLetter(before, after) : null;
        return (
          <div key={index}>
            {before && (
              <Node
                {...place}
                top={TOP}
                codon={before}
                detail={detail}
                number={number}
                mark={swapped}
              />
            )}
            <Node {...place} top={BOTTOM} codon={after} detail={detail} mark={swapped} isVariant />
          </div>
        );
      })}
    </div>
  );
}

type NodeProps = {
  left: string;
  top: number;
  codon: CodonInfo | null;
  detail: Detail;
  number?: number;
  /** The place of the swapped letter. Empty means that the whole codon is different. */
  mark?: number | null;
  isVariant?: boolean;
};

function Node({ left, top, codon, detail, number, mark, isVariant = false }: NodeProps) {
  const position = { left, top: `${top}%` };
  if (!codon) {
    return (
      <p
        style={position}
        className="absolute -translate-x-1/2 translate-y-3 text-sm text-crimson-light"
      >
        gone
      </p>
    );
  }
  const acid = AMINO_ACIDS[codon.aminoAcid]?.short ?? "?";
  const isStop = codon.aminoAcid === "*";
  const showCodons = detail !== "letters";
  return (
    <div style={position} className="absolute flex -translate-x-1/2 flex-col items-center">
      <div className="absolute bottom-3 flex flex-col items-center">
        {showCodons && number && (
          <span className="mb-1 animate-appear font-mono text-xs text-teal-light">{number}</span>
        )}
        <span
          className={`flex font-mono text-[0.95rem] font-medium transition-[letter-spacing,padding] duration-500 sm:text-2xl ${showCodons ? "rounded px-0.5 ring-1 ring-night-line sm:px-1.5" : "sm:tracking-[0.2em]"}`}
        >
          {[...codon.letters].map((letter, place) => (
            <span
              key={place}
              className={
                isVariant && (mark == null || mark === place)
                  ? "inline-block animate-roll text-crimson-light [animation-delay:0.6s]"
                  : ""
              }
            >
              {letter}
            </span>
          ))}
        </span>
      </div>
      <span
        className={`absolute size-2.5 -translate-y-1/2 ${isVariant ? "bg-crimson" : "bg-[#8b8b87]"} ${isStop ? "h-5 w-1" : "rounded-full"}`}
      />
      {detail === "amino acids" && (
        <span
          className={`absolute top-3.5 animate-rise text-sm font-medium sm:text-lg ${isVariant ? "text-crimson-light" : ""}`}
        >
          {acid}
        </span>
      )}
    </div>
  );
}
