import type { GuideSource } from "@/features/guides/guide-sources";

export const SOURCES: GuideSource[] = [
  {
    name: "RCSB Protein Data Bank",
    about:
      "The files of all five shapes, free for everyone to use. Berman and others, Nucleic Acids Research, 2000.",
    href: "https://www.rcsb.org/",
  },
  {
    name: "Molecular Biology of the Cell: The structure and function of DNA",
    about: "The double helix, its turns and grooves, and the pairs.",
    href: "https://www.ncbi.nlm.nih.gov/books/NBK26821/",
  },
  {
    name: "Molecular Biology of the Cell: DNA replication mechanisms",
    about: "Each copy keeps one old strand. One new strand is made in pieces.",
    href: "https://www.ncbi.nlm.nih.gov/books/NBK26850/",
  },
  {
    name: "National Human Genome Research Institute: Genome",
    about: "The human genome has about 3 billion letters.",
    href: "https://www.genome.gov/genetics-glossary/Genome",
  },
  {
    name: "National Human Genome Research Institute: Nucleosome",
    about: "About six feet of DNA are packed into a nucleus.",
    href: "https://www.genome.gov/genetics-glossary/Nucleosome",
  },
  {
    name: "National Human Genome Research Institute: Uracil",
    about: "RNA has U where DNA has T.",
    href: "https://www.genome.gov/genetics-glossary/Uracil",
  },
  {
    name: "PDB-101: DNA polymerase",
    about: "Where Taq polymerase comes from, and how PCR uses it.",
    href: "https://pdb101.rcsb.org/motm/3",
  },
  {
    name: "MedlinePlus Genetics: Genome editing and CRISPR-Cas9",
    about: "How the guide leads Cas9 to its place.",
    href: "https://medlineplus.gov/genetics/understanding/genomicresearch/genomeediting/",
  },
  {
    name: "UniProt: Hemoglobin subunit beta",
    about: "The protein of HBB, and that its first amino acid is removed.",
    href: "https://www.uniprot.org/uniprotkb/P68871",
  },
  {
    name: "MANE 1.5, NM_000518.5",
    about: "The letters of HBB.",
    href: "https://www.ncbi.nlm.nih.gov/nuccore/NM_000518.5",
  },
];
