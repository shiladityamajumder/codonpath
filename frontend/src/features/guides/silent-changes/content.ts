import type { GuideSource } from "../guide-sources";
import type { Question } from "../quiz";

export const QUESTIONS: Question[] = [
  {
    text: "GAG becomes GAA. What happens to the protein?",
    answers: [
      {
        text: "One amino acid is replaced",
        reply: "Look at the table again. Both groups stand for the same amino acid.",
      },
      {
        text: "It stays the same",
        isRight: true,
        reply: "GAG and GAA both stand for glutamate.",
      },
      {
        text: "It stops early",
        reply: "Only TAA, TAG and TGA are stop signals.",
      },
    ],
  },
  {
    text: "Which letter of a group can most often change without an effect?",
    answers: [
      { text: "The first", reply: "A new first letter nearly always means a new amino acid." },
      {
        text: "The second",
        reply: "A new second letter nearly always means another amino acid or a stop.",
      },
      {
        text: "The third",
        isRight: true,
        reply: "In the table, groups for the same amino acid mostly differ in their last letter.",
      },
    ],
  },
  {
    text: "Can a silent change ever cause a disease?",
    answers: [
      {
        text: "No, because the protein can’t change",
        reply: "The code is the same, but the letters also carry signals for cutting the message.",
      },
      {
        text: "Yes, in rare cases",
        isRight: true,
        reply: "In LMNA, a silent change makes the cell cut out 50 amino acids by mistake.",
      },
    ],
  },
];

export const SOURCES: GuideSource[] = [
  {
    name: "MedlinePlus Genetics: Do all gene variants affect health?",
    about: "Most variants have no effect on health",
    href: "https://medlineplus.gov/genetics/understanding/mutationsanddisorders/neutralmutations/",
  },
  {
    name: "MedlinePlus Genetics: LMNA gene",
    about: "The silent change that removes 50 amino acids",
    href: "https://medlineplus.gov/genetics/gene/lmna/",
  },
  {
    name: "MedlinePlus Genetics: Progeria",
    about: "The disease that this change causes, and how rare it is",
    href: "https://medlineplus.gov/genetics/condition/hutchinson-gilford-progeria-syndrome/",
  },
  {
    name: "Eriksson and others, Nature, 2003",
    about: "The study that found the change and the wrong cut",
    href: "https://doi.org/10.1038/nature01629",
  },
];
