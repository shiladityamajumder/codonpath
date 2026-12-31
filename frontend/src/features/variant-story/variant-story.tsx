"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { ArrowRight, CloseIcon, ExpandIcon } from "@/components/icons";
import type { VariantEffect } from "@/lib/api/client";
import { GenePlace } from "./gene-place";
import { PathDrawing, type Detail } from "./path-drawing";
import { ProteinBars } from "./protein-bars";
import { columnsFor, stepsFor, type Step } from "./steps";

type Props = { effect: VariantEffect; title: string };

const DETAILS: Partial<Record<Step["name"], Detail>> = {
  DNA: "letters",
  Codons: "codons",
  "Amino acids": "amino acids",
};

/** The change, one step at a time. Teachers can show it on the full screen. */
export function VariantStory({ effect, title }: Props) {
  const steps = stepsFor(effect);
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [isPresenting, setIsPresenting] = useState(false);
  if (steps.length === 0) return null;

  const go = (next: number) => setIndex(Math.min(Math.max(next, 0), steps.length - 1));

  function present() {
    setIsPresenting(true);
    dialog.current?.showModal();
    // Phones may refuse. The dialog already fills the window, so nothing is lost.
    void dialog.current?.requestFullscreen?.().catch(() => {});
  }

  function stopPresenting() {
    setIsPresenting(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }

  function handleKeys(event: KeyboardEvent) {
    if (event.key === "ArrowRight" || event.key === "PageDown") go(index + 1);
    else if (event.key === "ArrowLeft" || event.key === "PageUp") go(index - 1);
    else return;
    event.preventDefault();
  }

  const stage = <Stage effect={effect} steps={steps} index={index} onGo={go} />;
  return (
    <div>
      <div className="flex items-start justify-between gap-6">
        <h2 className="max-w-3xl title-lg">{title}</h2>
        <button
          type="button"
          onClick={present}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-night-line px-4 transition-colors hover:border-on-night"
        >
          <ExpandIcon />
          <span className="max-sm:sr-only">Present</span>
        </button>
      </div>
      {!isPresenting && stage}

      <dialog
        ref={dialog}
        aria-label={title}
        onClose={stopPresenting}
        onKeyDown={handleKeys}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-night text-on-night"
      >
        {isPresenting && (
          <div className="shell flex min-h-full flex-col justify-center py-10">
            <div className="flex items-start justify-between gap-6">
              <p className="title-lg">{title}</p>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Stop presenting"
                className="grid size-11 shrink-0 place-items-center"
              >
                <CloseIcon />
              </button>
            </div>
            {stage}
          </div>
        )}
      </dialog>
    </div>
  );
}

type StageProps = {
  effect: VariantEffect;
  steps: Step[];
  index: number;
  onGo: (index: number) => void;
};

function Stage({ effect, steps, index, onGo }: StageProps) {
  const step = steps[index];
  const detail = DETAILS[step.name];
  const isSwap = effect.readingRef.length === 1 && effect.readingAlt.length === 1;

  return (
    <div className="mt-8 sm:mt-10">
      {steps.length > 1 && (
        <ol className="grid grid-cols-4 gap-2 sm:gap-4">
          {steps.map(({ name }, place) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => onGo(place)}
                aria-current={place === index ? "step" : undefined}
                className="group min-h-11 w-full border-t-2 border-night-line pt-3 text-left text-sm text-on-night-soft transition-colors hover:text-on-night aria-[current=step]:border-crimson aria-[current=step]:text-on-night sm:text-base"
              >
                {name}
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-6">
        {detail && (
          <PathDrawing
            columns={columnsFor(effect)}
            firstCodon={effect.reading!.firstCodon}
            detail={detail}
            isSwap={isSwap}
          />
        )}
        {step.name === "Protein" && <ProteinBars effect={effect} />}
        {step.name === "Place" && <GenePlace effect={effect} />}
      </div>

      <div className="mt-6 flex flex-col gap-6 border-t border-night-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p aria-live="polite" className="min-h-22 max-w-2xl lead sm:min-h-16">
          {step.text}
        </p>
        {steps.length > 1 && (
          <div className="flex shrink-0 gap-3">
            <button
              type="button"
              onClick={() => onGo(index - 1)}
              disabled={index === 0}
              className="min-h-12 rounded-lg border border-night-line px-5 transition-colors enabled:hover:border-on-night disabled:opacity-40"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => onGo(index === steps.length - 1 ? 0 : index + 1)}
              className="button-main min-w-36"
            >
              {index === steps.length - 1 ? "Start again" : `Next: ${steps[index + 1].name}`}
              {index < steps.length - 1 && <ArrowRight />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
