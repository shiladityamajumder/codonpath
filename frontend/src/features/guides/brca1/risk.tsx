"use client";

import { useState } from "react";

import { Choice } from "../choice";
import { HundredDots, type DotGroup } from "../hundred-dots";

const CANCERS = [
  { value: "breast", name: "Breast cancer" },
  { value: "ovarian", name: "Ovarian cancer" },
] as const;
const GROUPS = [
  { value: "most", name: "Most women" },
  { value: "harmful", name: "With a harmful change" },
] as const;

type Cancer = (typeof CANCERS)[number]["value"];
type Group = (typeof GROUPS)[number]["value"];

/** Lifetime risks from the National Cancer Institute's BRCA fact sheet. */
const RISKS: Record<Cancer, Record<Group, { dots: DotGroup[]; rest: string; text: string }>> = {
  breast: {
    most: {
      dots: [{ count: 13, name: "Get breast cancer", look: "dark" }],
      rest: "Don’t get it",
      text: "About 13 of 100 women get breast cancer during their life.",
    },
    harmful: {
      dots: [{ count: 60, name: "Get breast cancer", look: "dark" }],
      rest: "The rest. The true number is above 60, so some of them get it too",
      text: "With a harmful change in BRCA1 or BRCA2, more than 60 of 100 women get breast cancer during their life. Many never do.",
    },
  },
  ovarian: {
    most: {
      dots: [{ count: 1, name: "Get ovarian cancer", look: "dark" }],
      rest: "Don’t get it",
      text: "About 1 of 100 women gets ovarian cancer during her life.",
    },
    harmful: {
      dots: [
        { count: 39, name: "Get ovarian cancer", look: "dark" },
        { count: 19, name: "Studies differ here", look: "striped" },
      ],
      rest: "Don’t get it",
      text: "With a harmful change in BRCA1, between 39 and 58 of 100 women get ovarian cancer during their life. Studies give different numbers.",
    },
  },
};

/** One hundred women, and how many of them get cancer. */
export function Risk() {
  const [cancer, setCancer] = useState<Cancer>("breast");
  const [group, setGroup] = useState<Group>("most");
  const { dots, rest, text } = RISKS[cancer][group];
  return (
    <figure>
      <div className="mb-10 grid gap-5 sm:grid-cols-2 sm:gap-8">
        <Choice label="Cancer" options={CANCERS} value={cancer} onChange={setCancer} />
        <Choice label="Women" options={GROUPS} value={group} onChange={setGroup} />
      </div>
      <HundredDots groups={dots} rest={rest} />
      <p aria-live="polite" className="mt-8 min-h-28 max-w-2xl border-t border-ink pt-5 lead">
        {text}
      </p>
      <figcaption className="mt-3 text-sm text-ink-soft">
        Averages for large groups. They can’t say what will happen to one person.
      </figcaption>
    </figure>
  );
}
