"use client";

import { useRef, useState } from "react";

import { CopyingStrand } from "@/features/dna-strand/copying-strand";
import { FIRST_EXON_LENGTH, HBB_CODING_SEQUENCE } from "@/features/gene-playground/hbb";
import { usePlayer } from "@/lib/motion";

const LETTERS = HBB_CODING_SEQUENCE.slice(0, FIRST_EXON_LENGTH);
const STEP = 1;

/** Pull the slider, or press play, to copy the start of HBB. */
export function Copying() {
  const [percent, setPercent] = useState(12);
  const figure = useRef<HTMLElement>(null);
  const player = usePlayer(figure, {
    time: 90,
    advance() {
      setPercent(Math.min(percent + STEP, 100));
      return percent + STEP < 100;
    },
  });

  function play() {
    if (percent === 100) setPercent(0);
    player.play();
  }

  return (
    <figure ref={figure}>
      <CopyingStrand
        letters={LETTERS}
        progress={percent / 100}
        label="A double strand of DNA opens from the left. Each half gets a new partner strand, so two double strands leave where one came in."
        className="h-88 sm:h-104"
      />
      <div className="shell mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
        <button
          type="button"
          onClick={player.isPlaying ? player.stop : play}
          className="button-main min-w-24"
        >
          {player.isPlaying ? "Pause" : "Play"}
        </button>
        <label className="flex min-w-56 flex-1 items-center gap-4">
          <span>Copied</span>
          <input
            type="range"
            min={0}
            max={100}
            value={percent}
            onChange={(event) => {
              player.stop();
              setPercent(Number(event.target.value));
            }}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-crimson"
          />
        </label>
        <ul className="flex gap-6 text-ink-soft">
          <li className="flex items-center gap-2">
            <span className="size-3.5 rounded-full bg-ink" /> Old strand
          </li>
          <li className="flex items-center gap-2">
            <span className="size-3.5 rounded-full bg-teal" /> New strand
          </li>
        </ul>
      </div>
    </figure>
  );
}
