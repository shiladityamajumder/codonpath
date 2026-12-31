"use client";

import { useState } from "react";

import { Choice } from "./choice";
import { chanceOf, childrenOf, type Copies } from "./family";

const OPTIONS: { value: Copies; name: string }[] = [
  { value: 0, name: "None" },
  { value: 1, name: "One" },
  { value: 2, name: "Two" },
];

type Props = {
  gene: string;
  /** What a changed copy is called, such as "sickle". */
  copyName: string;
  /** What two, one and no changed copies mean. */
  meanings: { two: string; one: string; none: string };
};

/** Pick the changed copies of two parents and see what each child can inherit. */
export function Inheritance({ gene, copyName, meanings }: Props) {
  const outcomes: { copies: Copies; name: string; text: string }[] = [
    { copies: 2, name: `Two ${copyName} copies`, text: meanings.two },
    { copies: 1, name: `One ${copyName} copy`, text: meanings.one },
    { copies: 0, name: `No ${copyName} copy`, text: meanings.none },
  ];
  const [first, setFirst] = useState<Copies>(1);
  const [second, setSecond] = useState<Copies>(1);
  const children = childrenOf(first, second);
  const capitalised = copyName.charAt(0).toUpperCase() + copyName.slice(1);

  return (
    <figure>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
        <Choice
          label={`${capitalised} copies of one parent`}
          options={OPTIONS}
          value={first}
          onChange={setFirst}
        />
        <Choice
          label={`${capitalised} copies of the other parent`}
          options={OPTIONS}
          value={second}
          onChange={setSecond}
        />
      </div>

      <p className="mt-10 text-ink-soft">Four equally likely ways to inherit {gene}</p>
      <ul className="mt-3 grid grid-cols-4 gap-2 sm:gap-4">
        {children.map(([one, two], index) => {
          const { name } = outcomes.find(({ copies }) => copies === Number(one) + Number(two))!;
          return (
            <li
              key={index}
              className="flex justify-center gap-3 rounded-lg border border-line bg-surface py-6 sm:gap-5 sm:py-8"
            >
              <GeneCopy isChanged={one} />
              <GeneCopy isChanged={two} />
              <span className="sr-only">{name}</span>
            </li>
          );
        })}
      </ul>

      <dl aria-live="polite" className="mt-8 border-t border-ink">
        {outcomes.map(({ copies, name, text }) => {
          const chance = chanceOf(children, copies);
          return (
            <div
              key={copies}
              className={`grid grid-cols-[7rem_1fr] items-baseline gap-x-5 border-b border-line py-4 transition-colors sm:grid-cols-[10rem_1fr] ${chance === "None" ? "text-ink-soft" : ""}`}
            >
              <dd className="order-first text-xl font-medium tracking-tight sm:text-2xl">
                {chance}
              </dd>
              <dt>
                <span className="font-medium">{name}</span>
                <span className="block text-ink-soft">{text}</span>
              </dt>
            </div>
          );
        })}
      </dl>
      <figcaption className="mt-5 max-w-2xl text-ink-soft">
        The chance is the same for every child, whatever the brothers and sisters inherited.
      </figcaption>
    </figure>
  );
}

/** One copy of the gene. A changed copy has a crimson band where the letter is different. */
function GeneCopy({ isChanged }: { isChanged: boolean }) {
  return (
    <span className="relative h-16 w-2.5 rounded-full bg-[#8b8b87] sm:h-20 sm:w-3" aria-hidden>
      {isChanged && (
        <span className="absolute -inset-x-1.5 top-4 h-2.5 animate-appear rounded-xs bg-crimson" />
      )}
    </span>
  );
}
