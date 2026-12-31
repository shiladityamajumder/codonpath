"use client";

import { useState } from "react";

import { Choice } from "../choice";

const KINDS = [
  { value: "usual", name: "Usual" },
  { value: "changed", name: "F508del" },
  { value: "helped", name: "F508del with medicine" },
] as const;
type Kind = (typeof KINDS)[number]["value"];

/** How many of the six channels get to the surface, and how thick the mucus is. */
const SCENES: Record<Kind, { arrived: number; mucus: number; text: string }> = {
  usual: {
    arrived: 6,
    mucus: 22,
    text: "The cell builds the channels and sends them to its surface. Salt moves out and water follows it, so the mucus stays thin.",
  },
  changed: {
    arrived: 0,
    mucus: 62,
    text: "Without number 508, the channel doesn’t hold its shape. The cell breaks it down before it gets to the surface. Too little water follows, and the mucus becomes thick.",
  },
  helped: {
    arrived: 4,
    mucus: 34,
    text: "Newer medicines help the channel hold its shape. More of them get to the surface and work there.",
  },
};

const SURFACE = 128;

/** One cell in the airway. The visitor picks the channel, and the mucus reacts. */
export function Channels() {
  const [kind, setKind] = useState<Kind>("usual");
  const { arrived, mucus, text } = SCENES[kind];

  return (
    <figure>
      <svg
        viewBox="0 0 400 270"
        className="max-h-[27rem] w-full"
        role="img"
        aria-label={`A cell in the airway. ${arrived} of 6 channels are at its surface, and the mucus is ${mucus > 50 ? "thick" : "thin"}.`}
      >
        <rect
          x="0"
          width="400"
          y="0"
          height={mucus}
          className="fill-[#c9c9c4] transition-[transform,height] duration-1000 ease-out"
          style={{ transform: `translateY(${SURFACE - mucus}px)`, height: mucus }}
        />
        <text x="8" y={SURFACE - 74} className="fill-ink-soft text-[13px]">
          Mucus in the airway
        </text>
        <rect x="0" y={SURFACE} width="400" height="142" className="fill-surface" />
        <path
          d={`M0 ${SURFACE}H400M0 ${SURFACE + 9}H400`}
          className="stroke-ink"
          strokeWidth="2.5"
        />
        <text x="8" y="258" className="fill-ink-soft text-[13px]">
          Inside the cell
        </text>
        <path
          d="M118 250q82 -26 164 0M136 262q64 -20 128 0"
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          className="stroke-[#8b8b87]"
        />
        <text x="292" y="258" className="fill-ink-soft text-[13px]">
          Built here
        </text>

        {Array.from({ length: 6 }, (_, index) => {
          const isThere = index < arrived;
          const x = isThere ? 45 + index * 62 : 140 + index * 24;
          const y = isThere ? SURFACE + 4.5 : 216 - (index % 2) * 18;
          return (
            <g
              key={index}
              style={{
                transform: `translate(${x}px, ${y}px) rotate(${isThere ? 0 : 50 + index * 35}deg)`,
              }}
              className={`transition-[transform,opacity] duration-1000 ease-out ${isThere ? "" : "opacity-45"}`}
            >
              <rect x="-11" y="-13" width="8" height="26" rx="3" className="fill-ink" />
              <rect x="3" y="-13" width="8" height="26" rx="3" className="fill-ink" />
              {kind !== "usual" && <circle cx="-7" cy="0" r="3" className="fill-crimson" />}
              {[-24, 22].map((dot) => (
                <circle
                  key={dot}
                  cy={dot}
                  r="3.6"
                  className={`fill-teal transition-opacity duration-500 ${isThere ? "delay-700" : "opacity-0"}`}
                />
              ))}
            </g>
          );
        })}
      </svg>

      <ul className="mt-6 flex flex-wrap gap-x-7 gap-y-2 text-sm">
        <li className="flex items-center gap-2">
          <span className="flex gap-0.5">
            <span className="h-4 w-1.5 rounded-sm bg-ink" />
            <span className="h-4 w-1.5 rounded-sm bg-ink" />
          </span>
          CFTR channel
        </li>
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-teal" /> Salt (chloride)
        </li>
        {kind !== "usual" && (
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-crimson" /> The place of the missing amino
            acid
          </li>
        )}
      </ul>

      <div className="mt-6 border-t border-ink pt-6">
        <Choice label="Channel" options={KINDS} value={kind} onChange={setKind} />
      </div>
      <p aria-live="polite" className="mt-6 min-h-34 max-w-2xl lead sm:min-h-24">
        {text}
      </p>
      <figcaption className="mt-3 text-sm text-ink-soft">
        A simple drawing, not to scale. The number of channels is only an example.
      </figcaption>
    </figure>
  );
}
