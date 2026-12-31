"use client";

import { useState } from "react";

/** The five classes, after MedlinePlus Genetics. */
const CLASSES = [
  {
    name: "Benign",
    text: "This change doesn’t cause the disease. There is plenty of research to show it.",
  },
  {
    name: "Likely benign",
    text: "This change probably doesn’t cause the disease, but there isn’t enough research to be certain.",
  },
  {
    name: "Uncertain",
    text: "Nobody can say yet. There isn’t enough research, or the studies disagree. The full name is “variant of uncertain significance”, or VUS.",
  },
  {
    name: "Likely pathogenic",
    text: "This change probably causes the disease, but there isn’t enough research to be certain.",
  },
  {
    name: "Pathogenic",
    text: "This change causes the disease or raises its risk. There is plenty of research to show it.",
  },
];

/** The scale on which experts place a variant. */
export function ClassScale() {
  const [chosen, setChosen] = useState(2);
  return (
    <figure>
      <div role="group" aria-label="The five classes" className="grid sm:grid-cols-5">
        {CLASSES.map(({ name }, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={index === chosen}
            onClick={() => setChosen(index)}
            className="min-h-12 border-l-4 border-line px-4 text-left text-lg font-medium tracking-tight text-ink-soft transition-colors hover:text-ink aria-pressed:border-crimson aria-pressed:text-ink sm:min-h-20 sm:border-t-4 sm:border-l-0 sm:px-0 sm:pr-3 sm:text-xl"
          >
            {name}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-8 min-h-28 max-w-3xl title-md">
        {CLASSES[chosen].text}
      </p>
      <figcaption className="mt-4 text-ink-soft">
        Choose a class to see what it means. Pathogenic is the medical word for “causes disease”.
      </figcaption>
    </figure>
  );
}
