import { alignCodons, type Column } from "@/features/variant-story/align";
import { differingLetter, linePaths } from "@/features/variant-story/path-line";
import type { CodonInfo, TranscriptInfo } from "@/lib/api/client";
import { COLOURS, INNER_WIDTH } from "./theme";

const HEIGHT = 220;
const HEIGHTS = { top: 70, middle: 122, bottom: 174 };
/** Without letters above them, the lines need less room. */
const PLAIN = { height: 130, at: { top: 13, middle: 65, bottom: 117 } };
const NODE = 140;

/** The codons of the usual gene and of the variant, as on the variant page. */
export function CodonDrawing({ columns, isSwap }: { columns: Column[]; isSwap: boolean }) {
  const width = INNER_WIDTH / columns.length;
  return (
    <div style={{ display: "flex", position: "relative", width: INNER_WIDTH, height: HEIGHT }}>
      <Lines columns={columns} width={width} />
      {columns.flatMap(({ before, after, changed }, index) => {
        const x = (index + 0.5) * width;
        if (!changed) return before ? [<Codon key={index} x={x} y={122} codon={before} />] : [];
        const mark = isSwap && before && after ? differingLetter(before, after) : undefined;
        return [
          before && <Codon key={`${index}-before`} x={x} y={HEIGHTS.top} codon={before} />,
          after && (
            <Codon
              key={`${index}-after`}
              x={x}
              y={HEIGHTS.bottom}
              codon={after}
              mark={mark}
              isVariant
            />
          ),
        ];
      })}
    </div>
  );
}

type CodonProps = { x: number; y: number; codon: CodonInfo; mark?: number; isVariant?: boolean };

/** Three letters above a dot on the line. Without `mark`, all letters of a variant are coloured. */
function Codon({ x, y, codon, mark, isVariant = false }: CodonProps) {
  return (
    <div
      style={{
        position: "absolute",
        left: x - NODE / 2,
        top: y - 58,
        width: NODE,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        fontFamily: "Geist Mono",
        fontWeight: 500,
        fontSize: 36,
        lineHeight: 1,
      }}
    >
      <div style={{ display: "flex", height: 48 }}>
        {[...codon.letters].map((letter, place) => (
          <span
            key={place}
            style={{
              color:
                isVariant && (mark === undefined || mark === place) ? COLOURS.crimson : COLOURS.ink,
            }}
          >
            {letter}
          </span>
        ))}
      </div>
      <div
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          background: isVariant ? COLOURS.crimson : COLOURS.grey,
        }}
      />
    </div>
  );
}

type LinesProps = {
  columns: Pick<Column, "changed" | "after">[];
  width: number;
  height?: number;
  at?: typeof HEIGHTS;
};

function Lines({ columns, width, height = HEIGHT, at = HEIGHTS }: LinesProps) {
  const { usual, variant } = linePaths(columns, at, width);
  return (
    <svg
      width={INNER_WIDTH}
      height={height}
      viewBox={`0 0 ${INNER_WIDTH} ${height}`}
      style={{ position: "absolute", left: 0, top: 0 }}
    >
      <path d={usual} fill="none" stroke={COLOURS.grey} strokeWidth="5" />
      <path d={variant} fill="none" stroke={COLOURS.crimson} strokeWidth="5" />
    </svg>
  );
}

/** Only the two lines, for pages that are not about one change. */
export function PlainLines() {
  const columns = Array.from({ length: 8 }, (_, i) => ({ changed: i === 5, after: null }));
  const width = INNER_WIDTH / columns.length;
  return (
    <div
      style={{ display: "flex", position: "relative", width: INNER_WIDTH, height: PLAIN.height }}
    >
      <Lines columns={columns} width={width} {...PLAIN} />
    </div>
  );
}

/** Codons 4 to 10 of HBB (NM_000518.5), and the change behind sickle cell disease. */
export function HomeDrawing() {
  const codons = (text: string) => text.split(" ").map((letters) => ({ letters, aminoAcid: "" }));
  const columns = alignCodons(
    {
      firstCodon: 4,
      before: codons("CTG ACT CCT GAG GAG AAG TCT"),
      after: codons("CTG ACT CCT GTG GAG AAG TCT"),
      lengthBefore: 147,
      lengthAfter: 147,
    },
    false,
  );
  return <CodonDrawing columns={columns} isSwap />;
}

/** For a change outside the code for the protein: the letters themselves. */
export function LetterChange({ before, after }: { before: string; after: string }) {
  const show = (letters: string) => {
    if (letters === "") return "gone";
    return letters.length > 10 ? `${letters.length} letters` : letters;
  };
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 40,
        height: 180,
        fontFamily: "Geist Mono",
        fontWeight: 500,
        fontSize: 84,
      }}
    >
      <span>{before === "" ? "nothing" : show(before)}</span>
      <svg width="90" height="40" viewBox="0 0 90 40">
        <path d="M0 20H84M66 4 84 20 66 36" fill="none" stroke={COLOURS.grey} strokeWidth="5" />
      </svg>
      <span style={{ color: COLOURS.crimson }}>{show(after)}</span>
    </div>
  );
}

/** The gene to scale: its exons on a line, in reading direction. */
export function ExonDrawing({ transcript }: { transcript: TranscriptInfo }) {
  const { start, end, strand, codingStart, codingEnd, exons } = transcript;
  if (start === null || end === null) return <PlainLines />;
  const scale = INNER_WIDTH / (end - start + 1);
  const block = (from: number, to: number, height: number, key: string) => (
    <div
      key={key}
      style={{
        position: "absolute",
        left: (strand === -1 ? end - to : from - start) * scale,
        top: (HEIGHT - height) / 2,
        width: Math.max(4, (to - from + 1) * scale),
        height,
        background: height > 60 ? COLOURS.ink : COLOURS.soft,
      }}
    />
  );
  return (
    <div style={{ display: "flex", position: "relative", width: INNER_WIDTH, height: HEIGHT }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: HEIGHT / 2 - 1,
          width: INNER_WIDTH,
          height: 3,
          background: COLOURS.ink,
        }}
      />
      {exons.map((exon) => block(exon.start, exon.end, 40, `low-${exon.number}`))}
      {codingStart !== null &&
        codingEnd !== null &&
        exons
          .map((exon) => ({
            number: exon.number,
            from: Math.max(exon.start, codingStart),
            to: Math.min(exon.end, codingEnd),
          }))
          .filter(({ from, to }) => from <= to)
          .map(({ number, from, to }) => block(from, to, 110, `coding-${number}`))}
    </div>
  );
}
