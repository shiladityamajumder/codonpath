import type { KeyboardEvent, ReactNode, RefObject } from "react";

import { MinusIcon, PlusIcon } from "@/components/icons";
import { NightButton } from "@/components/night-button";
import type { Movable, Status } from "./use-scene";

const TURN: Record<string, [number, number]> = {
  ArrowLeft: [-15, 0],
  ArrowRight: [15, 0],
  ArrowUp: [0, -15],
  ArrowDown: [0, 15],
};

type FrameProps = {
  frame: RefObject<HTMLDivElement | null>;
  scene: Movable | null;
  status: Status;
  /** Says what the drawing shows, for people who can't see it. */
  label: string;
  onLoad: () => void;
};

/** The box around a 3D drawing. The arrow keys turn it. Until it is ready, the box says why. */
export function DrawingFrame({ frame, scene, status, label, onLoad }: FrameProps) {
  const isReady = status === "ready";

  function handleKeys(event: KeyboardEvent) {
    const turn = TURN[event.key];
    if (!turn || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    scene?.turn(...turn);
  }

  return (
    <div
      ref={frame}
      role="group"
      aria-label={isReady ? `${label} Use the arrow keys to turn it.` : label}
      aria-busy={status === "loading"}
      tabIndex={isReady ? 0 : undefined}
      onKeyDown={handleKeys}
      className={`relative aspect-square max-h-[68svh] w-full touch-pan-y overflow-hidden rounded-lg border border-night-line sm:aspect-auto sm:h-[34rem] ${isReady ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      {!isReady && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-night p-6 text-center">
          <Waiting status={status} onLoad={onLoad} />
        </div>
      )}
    </div>
  );
}

type ControlsProps = {
  scene: Movable | null;
  isReady: boolean;
  isSpinning: boolean;
  onSpin: () => void;
  /** Buttons to show before the others. */
  children?: ReactNode;
};

export function DrawingControls({ scene, isReady, isSpinning, onSpin, children }: ControlsProps) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex flex-wrap gap-2">
        {children}
        <NightButton isOn={isSpinning} disabled={!isReady} onClick={onSpin}>
          Spin
        </NightButton>
      </div>
      <div className="flex gap-2">
        <NightButton aria-label="Zoom out" disabled={!isReady} onClick={() => scene?.zoom(0.75)}>
          <MinusIcon />
        </NightButton>
        <NightButton aria-label="Zoom in" disabled={!isReady} onClick={() => scene?.zoom(1.33)}>
          <PlusIcon />
        </NightButton>
      </div>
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
