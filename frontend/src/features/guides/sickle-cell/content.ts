import type { GuideSource } from "../guide-sources";
import type { Question } from "../quiz";

export const QUESTIONS: Question[] = [
  {
    text: "What does the changed letter do to the protein?",
    answers: [
      {
        text: "It makes the protein shorter",
        reply: "The protein keeps its full length. Only one amino acid in it is different.",
      },
      {
        text: "It replaces one amino acid",
        isRight: true,
        reply: "GAG becomes GTG, so the cell puts valine where glutamate usually is.",
      },
      {
        text: "It stops the protein from being made",
        reply: "The cell still makes the protein, with one different amino acid.",
      },
    ],
  },
  {
    text: "When do sickle hemoglobins stick together?",
    answers: [
      {
        text: "All the time",
        reply: "While they carry oxygen, they move freely, and the cell is round.",
      },
      {
        text: "When they carry oxygen",
        reply: "It’s the other way round. They stick once the oxygen is gone.",
      },
      {
        text: "After they give their oxygen away",
        isRight: true,
        reply: "Then they form stiff rods, and the rods bend the cell.",
      },
    ],
  },
  {
    text: "Both parents have one sickle copy. What is the chance of sickle cell disease for each child?",
    answers: [
      {
        text: "1 in 4",
        isRight: true,
        reply: "The child needs the sickle copy from both parents. That is one of four ways.",
      },
      {
        text: "1 in 2",
        reply: "That is the chance of getting just one sickle copy, which is the trait.",
      },
      {
        text: "Every child",
        reply: "Each parent also has a usual copy to pass on. Only one of four ways gives two.",
      },
    ],
  },
];

export const SOURCES: GuideSource[] = [
  {
    name: "MedlinePlus Genetics: HBB gene",
    about: "Hemoglobin, its four chains, and what the change does",
    href: "https://medlineplus.gov/genetics/gene/hbb/",
  },
  {
    name: "MedlinePlus: Sickle cell disease",
    about: "Stiff rods, how long the cells last, symptoms and treatment",
    href: "https://medlineplus.gov/sicklecelldisease.html",
  },
  {
    name: "PDB-101: Hemoglobin",
    about: "Why the hemoglobins stick once their oxygen is gone",
    href: "https://pdb101.rcsb.org/motm/41",
  },
  {
    name: "Protein Data Bank: 2HBS",
    about: "The measured structure of sickle hemoglobin without oxygen",
    href: "https://www.rcsb.org/structure/2HBS",
  },
  {
    name: "UniProt: P68871",
    about: "The removed first amino acid, and protection against malaria with one copy",
    href: "https://www.uniprot.org/uniprotkb/P68871/entry",
  },
  {
    name: "NHLBI: Sickle cell trait",
    about: "What it means to have one copy",
    href: "https://www.nhlbi.nih.gov/health/sickle-cell-disease/sickle-cell-trait",
  },
  {
    name: "MedlinePlus Genetics: Chances of inheriting a condition",
    about: "The chances for each child",
    href: "https://medlineplus.gov/genetics/understanding/inheritance/riskassessment/",
  },
  {
    name: "Piel and others, Nature Communications, 2010",
    about: "The world map of the sickle letter and malaria",
    href: "https://doi.org/10.1038/ncomms1104",
  },
  {
    name: "World Health Organization: Sickle-cell disease",
    about: "How many people live with it, and where",
    href: "https://www.who.int/news-room/fact-sheets/detail/sickle-cell-disease",
  },
  {
    name: "NHLBI: Sickle cell disease treatment",
    about: "Transplants and the gene therapies approved in 2023",
    href: "https://www.nhlbi.nih.gov/health/sickle-cell-disease/treatment",
  },
];
