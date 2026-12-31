"use client";

import { useRef, useState } from "react";

import { NightButton } from "@/components/night-button";
import { usePlayer } from "@/lib/motion";
import { describe, READ, readStart } from "./reading";

/** A ribosome that reads the start of HBB, three letters at a time, and builds the protein. */
export function ReadingMachine() {
  const [index, setIndex] = useState(0);
  const [isSickle, setIsSickle] = useState(false);
  const figure = useRef<HTMLElement>(null);
  const player = usePlayer(figure, {
    time: 1_700,
    advance() {
      setIndex(index + 1);
      return index + 1 < READ - 1;
    },
  });
  const codons = readStart(isSickle);

  function go(next: number) {
    player.stop();
    setIndex(next);
  }
  function play() {
    if (index === READ - 1) setIndex(0);
    player.play();
  }

  return (
    <figure ref={figure}>
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Which version to read">
        <NightButton isOn={!isSickle} onClick={() => setIsSickle(false)}>
          Usual gene
        </NightButton>
        <NightButton isOn={isSickle} onClick={() => setIsSickle(true)}>
          Sickle cell letter
        </NightButton>
      </div>

      <div
        aria-hidden
        className="relative h-88 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)] [--step:4.4rem] sm:[--step:6rem]"
      >
        <div className="absolute top-14 left-1/2 h-46 w-[calc(var(--step)*2.3)] -translate-x-1/2 rounded-[45%_45%_38%_38%] border border-night-line bg-night-raised" />
        <div className="absolute top-62 left-1/2 h-20 w-[calc(var(--step)*1.9)] -translate-x-1/2 rounded-[30%_30%_50%_50%] border border-night-line bg-night-raised" />

        {codons.slice(0, index + 1).map(({ short, isChanged }, place) => {
          const age = index - place;
          return (
            <span
              key={place}
              style={{
                transform: `translate(calc(-50% - ${age * 3}rem), ${age === 0 ? 0 : -3.6 + Math.sin(age * 0.9) * 0.9}rem)`,
              }}
              className="absolute top-27 left-1/2 transition-transform duration-700 ease-out"
            >
              <span
                className={`grid size-12 animate-appear place-items-center rounded-full text-sm font-medium [animation-delay:0.25s] ${isChanged ? "bg-crimson text-white" : "bg-on-night text-night"}`}
              >
                {short}
              </span>
            </span>
          );
        })}

        <div className="absolute top-45 left-1/2 h-15 w-(--step) -translate-x-1/2 rounded-lg border border-on-night-soft" />
        <div
          className="absolute top-45 left-1/2 flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(calc(var(--step) * ${-index - 0.5}))` }}
        >
          {codons.map(({ dna, rna, isChanged }, place) => (
            <span
              key={place}
              className={`w-(--step) text-center font-mono font-medium transition-opacity duration-700 ${place < index ? "opacity-75" : ""}`}
            >
              <span className="grid h-15 place-items-center text-xl sm:text-3xl">
                <Letters text={rna} isChanged={isChanged} />
              </span>
              <span className="mt-6 block text-sm text-on-night-soft sm:text-base">{dna}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-x-10 gap-y-6 border-t border-night-line pt-6 sm:flex-row sm:items-start sm:justify-between">
        <p
          aria-live={player.isPlaying ? "off" : "polite"}
          className="min-h-[4lh] lead sm:min-h-[2lh]"
        >
          <span className="text-teal-light">
            {index + 1} of {READ}:
          </span>{" "}
          {describe(codons[index], index)}
        </p>
        <div className="flex shrink-0 gap-2">
          <NightButton disabled={index === 0} onClick={() => go(index - 1)}>
            Back
          </NightButton>
          <NightButton disabled={index === READ - 1} onClick={() => go(index + 1)}>
            Next
          </NightButton>
          <button
            type="button"
            onClick={player.isPlaying ? player.stop : play}
            className="button-main min-w-24"
          >
            {player.isPlaying ? "Pause" : "Play"}
          </button>
        </div>
      </div>
      <figcaption className="mt-8 max-w-2xl text-on-night-soft">
        Large letters: the RNA copy, which has <span className="text-teal-light">U</span> where DNA
        has T. Small letters: the DNA of HBB. A simple drawing, not to scale. In a cell, small
        carriers called tRNA bring each amino acid.
      </figcaption>
    </figure>
  );
}

function Letters({ text, isChanged }: { text: string; isChanged: boolean }) {
  return (
    <span>
      {[...text].map((letter, place) => (
        <span
          key={`${place}${letter}`}
          className={
            isChanged && place === 1
              ? "inline-block animate-roll text-crimson-light"
              : letter === "U"
                ? "text-teal-light"
                : ""
          }
        >
          {letter}
        </span>
      ))}
    </span>
  );
}
