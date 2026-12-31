"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { MinusIcon, PlusIcon } from "@/components/icons";
import { formatCount } from "@/lib/format";
import { CERTAINTY, certaintyOf } from "./certainty";
import type { AminoAcidInfo, Scene, View } from "./scene";
import type { Mark } from "./variant-mark";

type Props = {
  modelUrl: string;
  /** Says what the drawing shows, for people who can't see it. */
  label: string;
  mark: Mark | null;
};

type Status = "waiting" | "asking" | "loading" | "ready" | "no-graphics" | "failed";

const TURN: Record<string, [number, number]> = {
  ArrowLeft: [-15, 0],
  ArrowRight: [15, 0],
  ArrowUp: [0, -15],
  ArrowDown: [0, 15],
};

/** The protein in 3D. Nothing is downloaded until the visitor gets near it. */
export function StructureViewer({ modelUrl, label, mark }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("waiting");
  const [scene, setScene] = useState<Scene | null>(null);
  const [pointed, setPointed] = useState<AminoAcidInfo | null>(null);
  const [view, setView] = useState<View>("whole");
  const [isSpinning, setIsSpinning] = useState(false);

  useEffect(() => {
    if (status !== "waiting") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setStatus(savesData() ? "asking" : "loading");
      },
      { rootMargin: "400px" },
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, [status]);

  const isWanted = status === "loading" || status === "ready";
  useEffect(() => {
    if (!isWanted) return;
    let isGone = false;
    let created: Scene | undefined;
    // Mol* gets an element of its own, because it keeps what it was given.
    const element = document.createElement("div");
    element.className = "absolute inset-0";
    frame.current!.append(element);

    (async () => {
      const { createScene, NoGraphicsError } = await import("./scene");
      if (isGone) return;
      try {
        const animate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        created = await createScene(element, { modelUrl, animate, onPoint: setPointed });
        if (isGone) return created.dispose();
        setScene(created);
      } catch (error) {
        if (!isGone) setStatus(error instanceof NoGraphicsError ? "no-graphics" : "failed");
      }
    })().catch(() => !isGone && setStatus("failed"));

    return () => {
      isGone = true;
      created?.dispose();
      element.remove();
      setScene(null);
    };
  }, [isWanted, modelUrl]);

  // Another amino acid at this place would mean that we mark the wrong spot. Then we mark nothing.
  const found = mark ? scene?.aminoAcids.get(mark.from) : undefined;
  const isSafe = found !== undefined && (!mark?.expected || mark.expected === found.short);
  const from = isSafe ? mark?.from : undefined;
  const to = isSafe ? mark?.to : undefined;

  useEffect(() => {
    if (!scene) return;
    let isOld = false;
    const range = from !== undefined && to !== undefined ? { from, to } : null;
    scene.mark(range).then(
      () => {
        if (isOld) return;
        scene.show("whole");
        setView("whole");
        setStatus("ready");
      },
      () => !isOld && setStatus("failed"),
    );
    return () => {
      isOld = true;
    };
  }, [scene, from, to]);

  const show = (next: View) => {
    scene?.show(next);
    setView(next);
  };
  const spin = () => {
    scene?.spin(!isSpinning);
    setIsSpinning(!isSpinning);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const turn = TURN[event.key];
    if (!turn || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    scene?.turn(...turn);
  };

  const isReady = status === "ready";
  // Expected until the shape says otherwise, so that nothing moves when it arrives.
  const hasMark = mark != null && (isSafe || !isReady);
  const shown = !isReady ? undefined : (pointed ?? (isSafe && from === to ? found : undefined));

  return (
    <div>
      <div
        ref={frame}
        role="group"
        aria-label={isReady ? `${label} Use the arrow keys to turn it.` : label}
        aria-busy={status === "loading"}
        tabIndex={isReady ? 0 : undefined}
        onKeyDown={onKeyDown}
        className={`relative aspect-square max-h-[68svh] w-full touch-pan-y overflow-hidden rounded-lg border border-night-line sm:aspect-auto sm:h-[34rem] ${isReady ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        {!isReady && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-night p-6 text-center">
            <Waiting status={status} onLoad={() => setStatus("loading")} />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap gap-2">
          {hasMark && (
            <>
              <Control isOn={view === "whole"} isReady={isReady} onClick={() => show("whole")}>
                Whole protein
              </Control>
              <Control isOn={view === "close"} isReady={isReady} onClick={() => show("close")}>
                Close up
              </Control>
            </>
          )}
          <Control isOn={isSpinning} isReady={isReady} onClick={spin}>
            Spin
          </Control>
        </div>
        <div className="flex gap-2">
          <Control label="Zoom out" isReady={isReady} onClick={() => scene?.zoom(0.75)}>
            <MinusIcon />
          </Control>
          <Control label="Zoom in" isReady={isReady} onClick={() => scene?.zoom(1.33)}>
            <PlusIcon />
          </Control>
        </div>
      </div>

      <p className="mt-4 min-h-14 sm:min-h-7">
        {shown ? (
          <>
            <span className="font-mono text-teal-light">
              {shown.short} {formatCount(shown.position)}
            </span>{" "}
            AlphaFold is {certaintyOf(shown.confidence).name.toLowerCase()} of this spot (
            {Math.round(shown.confidence)} out of 100).
          </>
        ) : (
          isReady && (
            <span className="text-on-night-soft">
              {mark && !isSafe
                ? "This shape has a different amino acid at that place, so we don’t mark it."
                : "Drag to turn it. Point at a part to see its name."}
            </span>
          )
        )}
      </p>
      <Legend hasMark={hasMark} />
    </div>
  );
}

function Waiting({ status, onLoad }: { status: Status; onLoad: () => void }) {
  switch (status) {
    case "asking":
      return (
        <Message text="Your browser is set to save data. The 3D drawing needs about 1 MB.">
          <button type="button" className="button-main" onClick={onLoad}>
            Load the 3D drawing
          </button>
        </Message>
      );
    case "failed":
      return (
        <Message text="The 3D drawing didn’t load. The rest of this page works without it.">
          <button type="button" className="button-main" onClick={onLoad}>
            Try again
          </button>
        </Message>
      );
    case "no-graphics":
      return (
        <Message text="This browser can’t show 3D drawings. The rest of this page works without them." />
      );
    default:
      return <p className="text-on-night-soft">Loading the 3D shape…</p>;
  }
}

function Message({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div role="status" className="grid max-w-sm justify-items-center gap-5">
      <p>{text}</p>
      {children}
    </div>
  );
}

type ControlProps = {
  onClick: () => void;
  isReady: boolean;
  children: ReactNode;
  /** For buttons that stay down. */
  isOn?: boolean;
  /** For buttons that show only a symbol. */
  label?: string;
};

function Control({ onClick, isReady, isOn, label, children }: ControlProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!isReady}
      aria-pressed={isOn}
      aria-label={label}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-4 transition-colors disabled:opacity-50 ${isOn ? "border-on-night bg-on-night text-ink" : "border-night-line hover:border-on-night-soft"}`}
    >
      {children}
    </button>
  );
}

function Legend({ hasMark }: { hasMark: boolean }) {
  return (
    <div className="mt-5 border-t border-night-line pt-5 text-sm">
      <p className="text-on-night-soft">How sure AlphaFold is of the shape, out of 100</p>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {CERTAINTY.map(({ name, range, swatch }) => (
          <li key={name} className="flex items-center gap-2">
            <span className={`h-2.5 w-6 rounded-full ${swatch}`} />
            {name}
            <span className="text-on-night-soft">{range}</span>
          </li>
        ))}
        {hasMark && (
          <li className="flex items-center gap-2">
            <span className="h-2.5 w-6 rounded-full bg-crimson-light" />
            Marked part
          </li>
        )}
      </ul>
    </div>
  );
}

function savesData(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}
