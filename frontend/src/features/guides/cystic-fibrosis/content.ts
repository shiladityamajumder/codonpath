import type { GuideSource } from "../guide-sources";
import type { Question } from "../quiz";

export const QUESTIONS: Question[] = [
  {
    text: "Three letters are gone. What happens to the rest of the protein?",
    answers: [
      {
        text: "It stays the same",
        isRight: true,
        reply: "Three letters are one full group, so the groups after the gap don’t shift.",
      },
      {
        text: "Every amino acid after it is different",
        reply: "That happens when the number of missing letters can’t be divided by three.",
      },
      {
        text: "It is never built",
        reply: "The cell does build the protein. It breaks it down afterwards.",
      },
    ],
  },
  {
    text: "Why does the F508del channel not let salt through?",
    answers: [
      {
        text: "It is blocked by mucus",
        reply: "The mucus is the result. The channel is missing from the surface first.",
      },
      {
        text: "It hardly ever gets to the cell’s surface",
        isRight: true,
        reply: "It doesn’t hold its shape, so the cell breaks it down on the way.",
      },
      {
        text: "It lets water through instead",
        reply: "Water follows the salt. Without the channel, too little of both gets out.",
      },
    ],
  },
  {
    text: "Someone has one changed and one usual copy of CFTR. What are they?",
    answers: [
      {
        text: "A carrier",
        isRight: true,
        reply: "Carriers are generally healthy, but they can pass the changed copy on.",
      },
      {
        text: "A person with cystic fibrosis",
        reply: "For the disease, both copies need a change that causes it.",
      },
      {
        text: "Neither, because the change is gone",
        reply: "The changed copy is still there, and children can inherit it.",
      },
    ],
  },
];

export const SOURCES: GuideSource[] = [
  {
    name: "MedlinePlus Genetics: CFTR gene",
    about: "The channel, and why it never reaches the surface",
    href: "https://medlineplus.gov/genetics/gene/cftr/",
  },
  {
    name: "MedlinePlus Genetics: Cystic fibrosis",
    about: "What the disease does to the body, and how common it is",
    href: "https://medlineplus.gov/genetics/condition/cystic-fibrosis/",
  },
  {
    name: "NHLBI: Causes of cystic fibrosis",
    about: "Salt, water and mucus, inheritance and carriers",
    href: "https://www.nhlbi.nih.gov/health/cystic-fibrosis/causes",
  },
  {
    name: "NHLBI: Treatment of cystic fibrosis",
    about: "Medicines for the channel, and who they help",
    href: "https://www.nhlbi.nih.gov/health/cystic-fibrosis/treatment",
  },
  {
    name: "Cheng and others, Cell, 1990",
    about: "The first evidence that the cell holds the changed channel back",
    href: "https://doi.org/10.1016/0092-8674(90)90148-8",
  },
  {
    name: "Baroni, Current Issues in Molecular Biology, 2025",
    about: "How the medicines help the channel fold and get to the surface",
    href: "https://doi.org/10.3390/cimb47020119",
  },
  {
    name: "UniProt: P13569",
    about: "The parts of the CFTR protein",
    href: "https://www.uniprot.org/uniprotkb/P13569/entry",
  },
];
