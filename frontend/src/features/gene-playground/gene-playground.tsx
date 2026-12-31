"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";

import { ArrowRight } from "@/components/icons";
import { canAnimate } from "@/components/reveal";
import { AMINO_ACIDS, LETTERS, splitCodons, translate } from "@/lib/science/genetic-code";
import { describeEdit, type Edit } from "./effect";
import { HBB_CODING_SEQUENCE, hbbVariantId } from "./hbb";

const CODONS = splitCodons(HBB_CODING_SEQUENCE);
const PLACES = ["First", "Second", "Third"];
const SICKLE_CELL: Edit = { codon: 7, place: 1, letter: "T" };
/** Shown one after another: a change without an effect, an early stop, and one new amino acid. */
const EXAMPLES: Edit[] = [
  { codon: 3, place: 2, letter: "C" },
  { codon: 40, place: 0, letter: "T" },
  SICKLE_CELL,
];
const EXAMPLE_TIME = 2_800;

/** The whole coding sequence of HBB. Pick a group of three letters, change one, see the result. */
export function GenePlayground() {
  const [edit, setEdit] = useState(SICKLE_CELL);
  const figure = useRef<HTMLElement>(null);
  const examples = useExamples(figure, setEdit);
  const result = describeEdit(CODONS, edit);

  function change(next: Edit) {
    examples.stop();
    setEdit(next);
  }

  return (
    <figure ref={figure}>
      <CodonField edit={edit} after={result.after} onChange={change} />

      <div className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-5 border-t border-ink pt-5 max-[22rem]:grid-cols-1 sm:gap-x-10">
        <LetterPicker key={edit.codon} edit={edit} before={result.before} onChange={change} />
        <div aria-live={examples.isPlaying ? "off" : "polite"} className="flex min-w-0 flex-col">
          <p className="text-teal">
            Codon {edit.codon} of {CODONS.length}
          </p>
          <p className="mt-1 text-xl leading-snug font-medium tracking-tight max-sm:min-h-[2lh] sm:text-2xl">
            {result.isChanged && result.names.from !== result.names.to
              ? `${result.names.from} becomes ${result.names.to === "Stop" ? "a stop" : result.names.to.toLowerCase()}`
              : result.names.from}
          </p>
          <p className="mt-2 min-h-18 text-ink-soft max-[22rem]:min-h-12 sm:min-h-12">
            {result.sentence}
          </p>
          <p className="mt-auto pt-2">
            {result.isChanged && (
              <Link
                href={`/variant/${hbbVariantId((edit.codon - 1) * 3 + edit.place, edit.letter)}`}
                prefetch={false}
                className="group inline-flex min-h-11 items-center gap-2 font-medium text-crimson"
              >
                Open this variant
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-start justify-between gap-6 text-sm">
        <figcaption className="text-ink-soft">
          The real coding sequence of HBB, a gene for hemoglobin: {HBB_CODING_SEQUENCE.length}{" "}
          letters in {CODONS.length} groups. Source: MANE 1.5, NM_000518.5.
        </figcaption>
        <button
          type="button"
          onClick={examples.isPlaying ? examples.stop : examples.play}
          className="-mt-3 min-h-11 min-w-24 shrink-0 text-right text-link"
        >
          {examples.isPlaying ? "Pause" : "Play examples"}
        </button>
      </div>
    </figure>
  );
}

/** Plays the examples once when the gene comes into view, unless the visitor was faster. */
function useExamples(figure: RefObject<HTMLElement | null>, show: (edit: Edit) => void) {
  const isTouched = useRef(false);
  const [next, setNext] = useState<number | null>(null);

  useEffect(() => {
    if (!figure.current || !canAnimate()) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        if (!isTouched.current) play();
      },
      { threshold: 0.4 },
    );
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, [figure]);

  useEffect(() => {
    if (next === null) return;
    const timer = setTimeout(() => {
      show(EXAMPLES[next]);
      setNext(next + 1 < EXAMPLES.length ? next + 1 : null);
    }, EXAMPLE_TIME);
    return () => clearTimeout(timer);
  }, [next, show]);

  function play() {
    isTouched.current = true;
    setNext(0);
  }
  function stop() {
    isTouched.current = true;
    setNext(null);
  }
  return { isPlaying: next !== null, play, stop };
}

type FieldProps = { edit: Edit; after: string; onChange: (edit: Edit) => void };

function CodonField({ edit, after, onChange }: FieldProps) {
  const field = useRef<HTMLDivElement>(null);

  function select(codon: number) {
    onChange({ codon, place: 1, letter: CODONS[codon - 1][1] });
  }

  /** Only the chosen codon is in the tab order. The arrow keys move through the others. */
  function handleKeys(event: KeyboardEvent) {
    const perRow = getComputedStyle(field.current!).gridTemplateColumns.split(" ").length;
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -perRow,
      ArrowDown: perRow,
    };
    const next = edit.codon + (steps[event.key] ?? 0);
    if (next === edit.codon || next < 1 || next > CODONS.length) return;
    event.preventDefault();
    select(next);
    field.current?.querySelectorAll("button")[next - 1].focus();
  }

  return (
    <div
      ref={field}
      role="group"
      aria-label="The HBB gene, in groups of three letters"
      onKeyDown={handleKeys}
      className="grid grid-cols-[repeat(auto-fill,minmax(2.2rem,1fr))] font-mono text-sm sm:grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] sm:text-base"
    >
      {CODONS.map((letters, index) => {
        const isChosen = index + 1 === edit.codon;
        const shown = isChosen ? after : letters;
        return (
          <button
            key={index}
            type="button"
            tabIndex={isChosen ? 0 : -1}
            aria-pressed={isChosen}
            aria-label={`Codon ${index + 1}, ${letters}, ${AMINO_ACIDS[translate(letters)].name}`}
            onClick={() => select(index + 1)}
            style={{ "--delay": `${index * 7}ms` } as CSSProperties}
            className="h-7 animate-read rounded-[3px] text-[#6b6b67] [animation-delay:var(--delay)] hover:bg-line hover:text-ink aria-pressed:bg-ink aria-pressed:text-white sm:h-8"
          >
            {[...shown].map((letter, place) => (
              <span
                key={`${place}${letter}`}
                className={
                  isChosen && letter !== letters[place]
                    ? "inline-block animate-roll font-semibold text-crimson-light"
                    : ""
                }
              >
                {letter}
              </span>
            ))}
          </button>
        );
      })}
    </div>
  );
}

type PickerProps = { edit: Edit; before: string; onChange: (edit: Edit) => void };

/** Three wheels with four letters each. Changing one sets the other two back. */
function LetterPicker({ edit, before, onChange }: PickerProps) {
  return (
    <div className="flex gap-1.5 self-start">
      {PLACES.map((name, place) => (
        <div
          key={name}
          role="group"
          aria-label={`${name} letter`}
          className="overflow-hidden rounded-lg border border-line bg-surface"
        >
          {LETTERS.map((letter) => {
            const isUsual = letter === before[place];
            const isChosen = edit.place === place ? letter === edit.letter : isUsual;
            const look = !isChosen
              ? "text-ink-soft hover:bg-line hover:text-ink"
              : isUsual
                ? "bg-ink text-white"
                : "bg-crimson text-white";
            return (
              <button
                key={letter}
                type="button"
                aria-pressed={isChosen}
                aria-label={isUsual ? `${letter}, the usual letter` : letter}
                onClick={() => onChange({ codon: edit.codon, place, letter })}
                className={`block h-11 w-11 font-mono text-lg font-medium -outline-offset-4 transition-colors sm:w-13 ${look}`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
