import type { GuideSource } from "../guide-sources";
import type { Question } from "../quiz";

export const QUESTIONS: Question[] = [
  {
    text: "What does the letter T change in the lactase protein?",
    answers: [
      {
        text: "One amino acid",
        reply: "The letter isn’t in the recipe for lactase at all.",
      },
      {
        text: "Nothing",
        isRight: true,
        reply: "The protein is the same. Only how long the gene stays on is different.",
      },
      {
        text: "It makes the protein longer",
        reply: "The protein keeps its length. The letter sits outside the gene.",
      },
    ],
  },
  {
    text: "Which is more common in adults around the world?",
    answers: [
      {
        text: "Lactase is turned down",
        isRight: true,
        reply: "It happens in most people. Drinking milk as an adult is the exception.",
      },
      {
        text: "Lactase stays on",
        reply: "That is common in northern Europe, but not in the world as a whole.",
      },
    ],
  },
  {
    text: "What did scientists find in East Africa?",
    answers: [
      {
        text: "The same letter as in Europe",
        reply: "They found other letters, very close to the European one.",
      },
      {
        text: "Other letters with the same result",
        isRight: true,
        reply: "The same ability came up more than once, each time with its own change.",
      },
      {
        text: "No change in the DNA",
        reply: "They found three changes there that keep lactase on.",
      },
    ],
  },
];

export const SOURCES: GuideSource[] = [
  {
    name: "MedlinePlus Genetics: Lactose intolerance",
    about: "Why lactase is turned down, who is affected, and that one copy is enough",
    href: "https://medlineplus.gov/genetics/condition/lactose-intolerance/",
  },
  {
    name: "MedlinePlus Genetics: MCM6 gene",
    about: "The switch for lactase that sits inside another gene",
    href: "https://medlineplus.gov/genetics/gene/mcm6/",
  },
  {
    name: "MedlinePlus Genetics: LCT gene",
    about: "What lactase does in the gut",
    href: "https://medlineplus.gov/genetics/gene/lct/",
  },
  {
    name: "Enattah and others, Nature Genetics, 2002",
    about: "The study that found the letter",
    href: "https://doi.org/10.1038/ng826",
  },
  {
    name: "Olds and Sibley, Human Molecular Genetics, 2003",
    about: "The test that showed the letter turning the gene up",
    href: "https://doi.org/10.1093/hmg/ddg244",
  },
  {
    name: "Tishkoff and others, Nature Genetics, 2007",
    about: "The other letters in East Africa, and how fast they spread",
    href: "https://doi.org/10.1038/ng1946",
  },
];
