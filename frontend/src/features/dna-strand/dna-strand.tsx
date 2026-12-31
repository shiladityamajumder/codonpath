"use client";

import { useEffect, useRef } from "react";

import { canAnimate } from "@/components/reveal";
import { firstPair, pointOn, turnToFace, type Strand } from "./helix";

const PARTNER: Record<string, string> = { A: "T", C: "G", G: "C", T: "A" };
/** How far the strand turns by itself when it comes into view, and for how long. */
const OPENING = { turn: 7, time: 3_000 };
const TURN_PER_PIXEL = 0.004;

type Props = { letters: string; changed: number; label: string; className?: string };

/** DNA with real letters. It turns when it comes into view, and then as the page is scrolled. */
export function DnaStrand({ letters, changed, label, className = "" }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const isMoving = canAnimate();
    const draw = createDrawing(element, context, letters, changed);
    let frame = 0;
    let isVisible = false;
    let openedAt: number | null = null;

    /** The changed letter faces the visitor when the drawing is in the middle of the screen. */
    function turnFromScrolling() {
      const { top, height } = element!.getBoundingClientRect();
      return (window.innerHeight / 2 - top - height / 2) * TURN_PER_PIXEL;
    }

    function paint(now: number) {
      frame = 0;
      openedAt ??= now;
      const passed = isMoving ? Math.min((now - openedAt) / OPENING.time, 1) : 1;
      const left = (1 - passed) ** 3 * OPENING.turn;
      draw(turnToFace(changed) + (isMoving ? turnFromScrolling() : 0) - left);
      if (passed < 1 && isVisible) request();
    }
    function request() {
      if (isVisible && frame === 0) frame = requestAnimationFrame(paint);
    }

    const visibility = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      request();
    });
    const size = new ResizeObserver(request);
    visibility.observe(element);
    size.observe(element);
    if (isMoving) window.addEventListener("scroll", request, { passive: true });
    // The letters are drawn with the page's own font, which may still be loading.
    void document.fonts.ready.then(request);
    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      size.disconnect();
      window.removeEventListener("scroll", request);
    };
  }, [letters, changed]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      className={`block w-full font-mono ${className}`}
    />
  );
}

function createDrawing(
  element: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  letters: string,
  changed: number,
) {
  const style = getComputedStyle(element);
  const color = (name: string) => style.getPropertyValue(`--color-${name}`);
  const [paper, ink, crimson] = ["paper", "ink", "crimson"].map(color);
  const far = "#c9c9c4";

  return (turned: number) => {
    const { clientWidth: width, clientHeight: height } = element;
    const density = Math.min(window.devicePixelRatio, 2);
    if (element.width !== Math.round(width * density) || element.height !== height * density) {
      element.width = Math.round(width * density);
      element.height = height * density;
    }
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    context.textAlign = "center";
    context.textBaseline = "middle";

    const gap = width < 640 ? 23 : 29;
    const bead = gap * 0.44;
    const radius = height / 2 - bead * 1.6;
    const visible = Math.ceil(width / gap) + 1;
    const first = firstPair(changed, visible);
    const place = (strand: Strand, pair: number) => {
      const { up, near } = pointOn(strand, pair, turned);
      return { x: (pair - first + 0.5) * gap, y: height / 2 - up * radius, near };
    };

    const parts: { near: number; draw: () => void }[] = [];
    for (let pair = first - 1; pair <= first + visible; pair++) {
      for (const strand of [0, 1] as const) {
        const [from, to] = [place(strand, pair), place(strand, pair + 1)];
        const near = (from.near + to.near) / 2;
        parts.push({ near: near - 0.2, draw: () => line(from, to, near > 0 ? ink : far, 2) });
      }
      const letter = letters[pair];
      if (!letter) continue;
      const isChanged = pair === changed;
      const [one, two] = [place(0, pair), place(1, pair)];
      const near = (one.near + two.near) / 2;
      parts.push({
        near: near - 0.3,
        draw: () => line(one, two, isChanged ? crimson : near > 0 ? "#8c8c88" : far, 1.5),
      });
      for (const [point, text] of [
        [one, letter],
        [two, PARTNER[letter]],
      ] as const) {
        const look = isChanged && point === one ? "changed" : isChanged ? "partner" : "usual";
        parts.push({ near: point.near, draw: () => drawBead(point, text, look) });
      }
    }
    // The far parts first, so that the near ones cover them.
    for (const part of parts.sort((a, b) => a.near - b.near)) part.draw();

    type Point = ReturnType<typeof place>;
    /** From the edge of one bead to the edge of the next, so that no line crosses a letter. */
    function line(from: Point, to: Point, stroke: string, thickness: number) {
      const [across, down] = [to.x - from.x, to.y - from.y];
      const length = Math.hypot(across, down);
      const [start, end] = [sizeOf(from) / length, 1 - sizeOf(to) / length];
      if (start >= end) return;
      context.strokeStyle = stroke;
      context.lineWidth = thickness;
      context.beginPath();
      context.moveTo(from.x + across * start, from.y + down * start);
      context.lineTo(from.x + across * end, from.y + down * end);
      context.stroke();
    }
    function sizeOf({ near }: Point) {
      return bead * (0.82 + near * 0.18);
    }
    function drawBead(point: Point, text: string, look: "changed" | "partner" | "usual") {
      const { x, y, near } = point;
      const size = sizeOf(point) * (look === "changed" ? 1.3 : 1);
      const isNear = near > 0;
      const outline = look !== "usual" ? crimson : isNear ? ink : far;
      context.beginPath();
      context.arc(x, y, size, 0, 2 * Math.PI);
      context.fillStyle = look === "changed" ? crimson : isNear && look === "usual" ? ink : paper;
      context.fill();
      context.lineWidth = 1.5;
      context.strokeStyle = outline;
      context.stroke();
      context.fillStyle =
        look === "partner" ? crimson : look === "changed" || isNear ? "#fff" : "#8c8c88";
      context.font = `500 ${(size * 1.15).toFixed(1)}px ${style.fontFamily}`;
      context.fillText(text, x, y + size * 0.06);
    }
  };
}
