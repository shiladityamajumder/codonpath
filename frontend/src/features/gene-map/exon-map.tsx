import type { TranscriptInfo } from "@/lib/api/client";
import { formatCount, plural } from "@/lib/format";

/**
 * The gene from its first exon to its last, to scale. Tall blocks are turned into protein.
 * Low blocks are copied, but not turned into protein.
 */
export function ExonMap({ transcript }: { transcript: TranscriptInfo }) {
  const { start, end, strand, codingStart, codingEnd, exons } = transcript;
  if (start === null || end === null || exons.length === 0) {
    return <p>This gene’s exons have no position on the reference genome that we use.</p>;
  }
  const length = end - start + 1;
  // Draw in reading direction, so that exon 1 is always on the left.
  const place = (from: number, to: number) => {
    const offset = strand === -1 ? end - to : from - start;
    return {
      left: `${(offset / length) * 100}%`,
      width: `max(2px, ${((to - from + 1) / length) * 100}%)`,
    };
  };

  return (
    <figure>
      <div
        className="relative h-20 animate-draw"
        role="img"
        aria-label={`${plural(exons.length, "exon")} across ${formatCount(length)} letters`}
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-ink" />
        {exons.map((exon) => (
          <div
            key={`low-${exon.number}`}
            className="absolute top-1/2 h-5 -translate-y-1/2 bg-ink-soft"
            style={place(exon.start, exon.end)}
          />
        ))}
        {codingStart !== null &&
          codingEnd !== null &&
          exons
            .map(({ number, start, end }) => ({
              number,
              from: Math.max(start, codingStart),
              to: Math.min(end, codingEnd),
            }))
            .filter(({ from, to }) => from <= to)
            .map(({ number, from, to }) => (
              <div
                key={number}
                title={`Exon ${number}`}
                className="absolute top-1/2 h-14 -translate-y-1/2 bg-ink"
                style={place(from, to)}
              />
            ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm text-teal">
        <span>Exon 1</span>
        <span className="max-sm:order-last max-sm:w-full">
          {plural(exons.length, "exon")} in {formatCount(length)} letters
        </span>
        <span>{exons.length > 1 && `Exon ${exons.length}`}</span>
      </figcaption>
      <p className="mt-5 max-w-2xl text-ink-soft">
        Tall blocks hold the code for the protein. Low blocks are copied, but not turned into
        protein. The line between them is cut out.
      </p>
    </figure>
  );
}
