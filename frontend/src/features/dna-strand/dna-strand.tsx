"use client";

import { useEffect, useRef, type PointerEvent } from "react";

import { canAnimate } from "@/lib/motion";
import { firstPair, PARTNER, pointOn, TURN_PER_PAIR, turnToFace, type Strand } from "./helix";
import { animateCanvas, createPainter } from "./painter";

/** How far the strand turns by itself when it comes into view, and for how long. */
const OPENING = { turn: 7, time: 3_000 };
const TURN_PER_PIXEL = 0.004;
const POP_TIME = 700;

type Props = {
  letters: string;
  /** The pair to mark, counted from 0. It is always in view. */
  changed: number;
  label: string;
  className?: string;
  onNight?: boolean;
};

/**
 * DNA with real letters. It turns when it comes into view, as the page is scrolled, and when it is
 * pulled sideways. If the marked letter is replaced, the new one jumps out for a moment.
 */
export function DnaStrand({ letters, changed, label, className = "", onNight = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef({ letters, since: -Infinity });
  const pull = useRef({ turn: 0, speed: 0, x: null as number | null, gap: 29 });
  const redraw = useRef(() => {});

  useEffect(() => {
    const element = canvas.current;
    const painter = element && createPainter(element, onNight);
    if (!element || !painter) return;
    const isMoving = canAnimate();
    let openedAt: number | null = null;

    /** The marked letter faces the visitor when the drawing is in the middle of the screen. */
    function turnFromScrolling() {
      const { top, height } = element!.getBoundingClientRect();
      return (window.innerHeight / 2 - top - height / 2) * TURN_PER_PIXEL;
    }

    const loop = animateCanvas(element, (now) => {
      openedAt ??= now;
      const opened = isMoving ? Math.min((now - openedAt) / OPENING.time, 1) : 1;
      const popped = isMoving ? Math.min((now - shown.current.since) / POP_TIME, 1) : 1;
      const hand = pull.current;
      if (hand.x === null) {
        hand.turn += hand.speed;
        hand.speed = Math.abs(hand.speed) < 0.001 || !isMoving ? 0 : hand.speed * 0.95;
      }
      const turned =
        turnToFace(changed) +
        (isMoving ? turnFromScrolling() : 0) -
        (1 - opened) ** 3 * OPENING.turn +
        hand.turn;
      draw(turned, 1.3 + Math.sin(popped * Math.PI) * 0.7);
      return opened < 1 || popped < 1 || hand.speed !== 0;
    });

    function draw(turned: number, markSize: number) {
      const { clientWidth: width, clientHeight: height } = element!;
      const { letters } = shown.current;
      const gap = Math.min(Math.max(width < 640 ? 23 : 29, width / letters.length), 40);
      pull.current.gap = gap;
      const bead = gap * 0.44;
      const radius = height / 2 - bead * 1.7;
      const visible = Math.ceil(width / gap);
      const first = firstPair(changed, visible, letters.length);
      const place = (strand: Strand, pair: number) => {
        const { up, near } = pointOn(strand, pair, turned);
        return { x: (pair - first + 0.5) * gap, y: height / 2 - up * radius, near };
      };

      painter!.begin(bead);
      for (let pair = Math.floor(first) - 1; pair <= first + visible + 1; pair++) {
        for (const strand of [0, 1] as const) {
          painter!.strand(place(strand, pair), place(strand, pair + 1));
        }
        const letter = letters[pair];
        if (!letter) continue;
        const isChanged = pair === changed;
        const [one, two] = [place(0, pair), place(1, pair)];
        painter!.bond(one, two, isChanged ? "changed" : "usual");
        painter!.letter(one, letter, isChanged ? "changed" : "usual", isChanged ? markSize : 1);
        painter!.letter(two, PARTNER[letter], isChanged ? "partner" : "usual");
      }
      painter!.finish();
    }

    redraw.current = loop.request;
    if (isMoving) window.addEventListener("scroll", loop.request, { passive: true });
    return () => {
      loop.stop();
      window.removeEventListener("scroll", loop.request);
    };
  }, [changed, onNight]);

  useEffect(() => {
    if (shown.current.letters === letters) return;
    shown.current = { letters, since: performance.now() };
    redraw.current();
  }, [letters]);

  function grab(event: PointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pull.current.x = event.clientX;
    pull.current.speed = 0;
  }
  function move(event: PointerEvent) {
    const hand = pull.current;
    if (hand.x === null) return;
    hand.speed = (-(event.clientX - hand.x) / hand.gap) * TURN_PER_PAIR;
    hand.turn += hand.speed;
    hand.x = event.clientX;
    redraw.current();
  }
  function letGo() {
    pull.current.x = null;
    redraw.current();
  }

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      onPointerDown={grab}
      onPointerMove={move}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      className={`block w-full cursor-grab touch-pan-y font-mono active:cursor-grabbing ${className}`}
    />
  );
}
