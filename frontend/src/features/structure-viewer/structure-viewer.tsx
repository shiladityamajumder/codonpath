"use client";

import { useEffect, useState } from "react";

import { NightButton } from "@/components/night-button";
import { formatCount } from "@/lib/format";
import { CERTAINTY, certaintyOf } from "./certainty";
import { DrawingControls, DrawingFrame } from "./drawing-frame";
import type { AminoAcidInfo } from "./scene";
import type { View } from "./stage";
import { useScene } from "./use-scene";
import type { Mark } from "./variant-mark";

type Props = {
  modelUrl: string;
  /** Says what the drawing shows, for people who can't see it. */
  label: string;
  mark: Mark | null;
};

/** The protein in 3D, as AlphaFold predicts it. */
export function StructureViewer({ modelUrl, label, mark }: Props) {
  const [pointed, setPointed] = useState<AminoAcidInfo | null>(null);
  const [view, setView] = useState<View>("whole");
  const [isSpinning, setIsSpinning] = useState(false);
  const { frame, status, setStatus, scene } = useScene(
    modelUrl,
    async (element, animate) => {
      const { createScene } = await import("./scene");
      return createScene(element, { modelUrl, animate, onPoint: setPointed });
    },
    { isFinished: false },
  );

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
  }, [scene, from, to, setStatus]);

  const show = (next: View) => {
    scene?.show(next);
    setView(next);
  };
  const spin = () => {
    scene?.spin(!isSpinning);
    setIsSpinning(!isSpinning);
  };

  const isReady = status === "ready";
  // Expected until the shape says otherwise, so that nothing moves when it arrives.
  const hasMark = mark !== null && (isSafe || !isReady);
  const shown = !isReady ? undefined : (pointed ?? (isSafe && from === to ? found : undefined));

  return (
    <div>
      <DrawingFrame
        frame={frame}
        scene={scene}
        status={status}
        label={label}
        onLoad={() => setStatus("loading")}
      />
      <DrawingControls scene={scene} isReady={isReady} isSpinning={isSpinning} onSpin={spin}>
        {hasMark && (
          <>
            <NightButton isOn={view === "whole"} disabled={!isReady} onClick={() => show("whole")}>
              Whole protein
            </NightButton>
            <NightButton isOn={view === "close"} disabled={!isReady} onClick={() => show("close")}>
              Close up
            </NightButton>
          </>
        )}
      </DrawingControls>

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
