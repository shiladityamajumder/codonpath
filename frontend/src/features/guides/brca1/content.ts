import type { GuideSource } from "../guide-sources";
import type { Question } from "../quiz";

export const QUESTIONS: Question[] = [
  {
    text: "Why is losing two letters often worse than losing three?",
    answers: [
      {
        text: "Two letters are harder to repair",
        reply: "Repair is not the reason. Think of how a cell groups the letters.",
      },
      {
        text: "All the groups after the gap shift",
        isRight: true,
        reply:
          "Cells read in threes. After two missing letters, every group begins in a new place.",
      },
      {
        text: "It isn’t, because fewer letters are lost",
        reply: "The number itself matters less than whether it can be divided by three.",
      },
    ],
  },
  {
    text: "Does everyone with a harmful change in BRCA1 get cancer?",
    answers: [
      {
        text: "Yes",
        reply: "Many never do. The change raises the risk, and other things matter too.",
      },
      {
        text: "No, but their risk is higher",
        isRight: true,
        reply: "For breast cancer, it is more than 60 of 100 women instead of about 13.",
      },
      {
        text: "No, their risk is the same",
        reply: "The risk is clearly higher, for breast cancer, ovarian cancer and some others.",
      },
    ],
  },
  {
    text: "One parent has a harmful change in BRCA1. Who can inherit it?",
    answers: [
      {
        text: "Only daughters",
        reply: "Sons inherit it just as often. It raises some risks for men as well.",
      },
      {
        text: "Every child",
        reply: "The parent also has a usual copy and passes on only one of the two.",
      },
      {
        text: "Each child, with a chance of 1 in 2",
        isRight: true,
        reply: "It makes no difference whether the change comes from the mother or the father.",
      },
    ],
  },
];

export const SOURCES: GuideSource[] = [
  {
    name: "National Cancer Institute: BRCA gene changes",
    about: "All risk numbers, the second copy, screening and other choices",
    href: "https://www.cancer.gov/about-cancer/causes-prevention/genetics/brca-fact-sheet",
  },
  {
    name: "MedlinePlus Genetics: BRCA1 gene",
    about: "What the protein does, and why it is lost",
    href: "https://medlineplus.gov/genetics/gene/brca1/",
  },
  {
    name: "National Human Genome Research Institute: Frameshift",
    about: "Why the number of missing letters matters",
    href: "https://www.genome.gov/genetics-glossary/Frameshift-Mutation",
  },
];
