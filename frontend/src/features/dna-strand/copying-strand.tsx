"use client";

import { useEffect, useRef } from "react";

import { canAnimate } from "@/lib/motion";
import { openness, PARTNER, pointOn, type Strand } from "./helix";
import { animateCanvas, createPainter, type Point } from "./painter";

type Props = {
  letters: string;
  /** How much has been copied, from 0 to 1. */
  progress: number;
  label: string;
  className?: string;
};

/** One DNA that comes apart and becomes two. Each old strand gets a new partner. */
export function CopyingStrand({ letters, progress, label, className = "" }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(progress);
  const redraw = useRef(() => {});

  useEffect(() => {
    const element = canvas.current;
    const painter = element && createPainter(element, false);
    if (!element || !painter) return;
    const isMoving = canAnimate();
    let shown = wanted.current;

    const loop = animateCanvas(element, () => {
      // Follows the slider with a little delay, which makes big jumps smooth.
      const rest = wanted.current - shown;
      shown = !isMoving || Math.abs(rest) < 0.0005 ? wanted.current : shown + rest * 0.14;
      draw(shown);
      return shown !== wanted.current;
    });

    function draw(copied: number) {
      const { clientWidth: width, clientHeight: height } = element!;
      const gap = width < 640 ? 23 : 30;
      const bead = gap * 0.42;
      const visible = Math.ceil(width / gap);
      const fork = -1 + copied * (visible + 8);
      const radius = height * 0.17;
      const turned = -copied * 5;

      /** The old strands go up and down. Each new one keeps the place beside its partner. */
      const place = (strand: Strand, pair: number, half: -1 | 1): Point => {
        const { up, near } = pointOn(strand, pair, turned);
        const away = openness(pair, fork) * height * 0.26 * half;
        return { x: (pair + 0.5) * gap, y: height / 2 + away - up * radius, near };
      };
      /** A new letter joins when its pair is almost fully open. */
      const joined = (pair: number) => Math.max(0, (openness(pair, fork) - 0.7) / 0.3);

      painter!.begin(bead);
      for (let pair = -1; pair <= visible; pair++) {
        for (const [strand, half] of [
          [0, -1],
          [1, 1],
        ] as const) {
          const other = strand === 0 ? 1 : 0;
          const old = place(strand, pair, half);
          const fresh = place(other, pair, half);
          painter!.strand(old, place(strand, pair + 1, half));
          if (joined(pair + 1) > 0) {
            painter!.strand(fresh, place(other, pair + 1, half), "new", joined(pair + 1));
          }
          const letter = letters[pair];
          if (!letter) continue;
          const [oldText, newText] =
            strand === 0 ? [letter, PARTNER[letter]] : [PARTNER[letter], letter];
          painter!.letter(old, oldText);
          if (joined(pair) > 0) {
            painter!.bond(old, fresh, "usual", joined(pair));
            painter!.letter(fresh, newText, "new", joined(pair));
          }
        }
        if (letters[pair] && openness(pair, fork) < 0.35) {
          const closed = 1 - openness(pair, fork) / 0.35;
          painter!.bond(place(0, pair, -1), place(1, pair, 1), "usual", closed);
        }
      }
      painter!.finish();
    }

    redraw.current = loop.request;
    return loop.stop;
  }, [letters]);

  useEffect(() => {
    wanted.current = progress;
    redraw.current();
  }, [progress]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      className={`block w-full font-mono ${className}`}
    />
  );
}
