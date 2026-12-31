import type { GuideSource } from "../guide-sources";
import type { Question } from "../quiz";

export const QUESTIONS: Question[] = [
  {
    text: "What does “uncertain significance” mean?",
    answers: [
      {
        text: "The change is a little harmful",
        reply: "It isn’t a middle step between good and bad. It means that nobody can say yet.",
      },
      {
        text: "There isn’t enough evidence to decide",
        isRight: true,
        reply: "The change may turn out to matter, or not. Most often, it doesn’t.",
      },
      {
        text: "The test went wrong",
        reply: "The test found a real change. What it means is the open question.",
      },
    ],
  },
  {
    text: "What do ClinVar’s stars tell you?",
    answers: [
      {
        text: "How dangerous the change is",
        reply: "A harmless change can have four stars, and a harmful one can have none.",
      },
      {
        text: "How well the answer was reviewed",
        isRight: true,
        reply: "More stars mean that more people, or an expert group, have checked it.",
      },
      {
        text: "How common the change is",
        reply: "Stars say nothing about how many people have the change.",
      },
    ],
  },
  {
    text: "When uncertain results get a clear answer, what is it usually?",
    answers: [
      {
        text: "Harmless",
        isRight: true,
        reply: "In a large study of cancer genes, that was so for about 9 of 10.",
      },
      {
        text: "Harmful",
        reply: "That happens too, but in the study it was only about 1 of 10.",
      },
    ],
  },
];

export const SOURCES: GuideSource[] = [
  {
    name: "MedlinePlus Genetics: Do all gene variants affect health?",
    about: "The five classes and what they mean",
    href: "https://medlineplus.gov/genetics/understanding/mutationsanddisorders/neutralmutations/",
  },
  {
    name: "MedlinePlus Genetics: What do the results of genetic tests mean?",
    about: "What an uncertain result can and can’t tell you",
    href: "https://medlineplus.gov/genetics/understanding/testing/interpretingresults/",
  },
  {
    name: "Richards and others, Genetics in Medicine, 2015",
    about: "The rules that laboratories use, and why uncertain results shouldn’t guide treatment",
    href: "https://doi.org/10.1038/gim.2015.30",
  },
  {
    name: "Mersch and others, JAMA, 2018",
    about: "How often answers changed in 1.45 million people",
    href: "https://doi.org/10.1001/jama.2018.13152",
  },
  {
    name: "ClinVar: Review status",
    about: "What the stars stand for",
    href: "https://www.ncbi.nlm.nih.gov/clinvar/docs/review_status/",
  },
];
