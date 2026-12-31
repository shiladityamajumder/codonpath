/** Structures that were measured in laboratories. The files come from the Protein Data Bank. */

export type MoleculePart = {
  name: string;
  /** The names of the chains in the file. */
  chains: string[];
  /** One of our colours, without "--color-". */
  colour: "on-night" | "on-night-soft" | "certain-2" | "certain-3" | "crimson-light";
};

export type Molecule = {
  id: string;
  button: string;
  title: string;
  text: string;
  /** Says what the drawing shows, for people who can't see it. */
  label: string;
  parts: MoleculePart[];
  withAtoms?: boolean;
  measuredBy: string;
  link?: { href: string; name: string };
};

export const MOLECULES: Molecule[] = [
  {
    id: "1BNA",
    button: "A piece of DNA",
    title: "Twelve pairs, atom by atom",
    text: "A little more than one turn of DNA. The two strands wind around each other, and the letters meet in the middle. Look for the two grooves: a wide one and a narrow one. Proteins use them to read the letters without opening the DNA.",
    label: "A short double helix of DNA with all its atoms.",
    parts: [
      { name: "First strand", chains: ["A"], colour: "on-night" },
      { name: "Second strand", chains: ["B"], colour: "certain-3" },
    ],
    withAtoms: true,
    measuredBy: "Drew and others, 1981",
  },
  {
    id: "1KX5",
    button: "DNA on a spool",
    title: "How a long thread fits into a cell",
    text: "Here 147 pairs of letters are wrapped around eight proteins, called histones. A cell packs its DNA onto millions of such spools. That is how about six feet of it fit into a nucleus. These histones come from a frog.",
    label: "DNA wound around a core of eight histone proteins, like thread on a spool.",
    parts: [
      { name: "DNA", chains: ["I", "J"], colour: "on-night" },
      { name: "Histones", chains: ["A", "B", "C", "D", "E", "F", "G", "H"], colour: "certain-3" },
    ],
    measuredBy: "Davey and others, 2002",
  },
  {
    id: "1TUP",
    button: "A protein that reads DNA",
    title: "p53 finds its place on the DNA",
    text: "p53 is a human protein that protects us from tumours. It holds on to DNA at certain letters and switches genes on there. Its gene, TP53, is the one that is changed most often in human cancers.",
    label: "Three copies of the protein p53 next to a piece of DNA. One holds on to the letters.",
    parts: [
      { name: "DNA", chains: ["E", "F"], colour: "on-night" },
      { name: "p53", chains: ["A", "B", "C"], colour: "certain-3" },
    ],
    measuredBy: "Cho and others, 1994",
    link: { href: "/gene/TP53", name: "See the known variants in TP53" },
  },
  {
    id: "1TAU",
    button: "A copying machine",
    title: "The protein that copies DNA in the laboratory",
    text: "Taq polymerase comes from a bacterium that lives in hot springs, so heat doesn’t harm it. Laboratories use it to make millions of copies of a piece of DNA. The method is called PCR.",
    label: "A large protein that holds a short piece of DNA.",
    parts: [
      { name: "DNA", chains: ["P", "T"], colour: "on-night" },
      { name: "Taq polymerase", chains: ["A"], colour: "certain-3" },
    ],
    measuredBy: "Eom and others, 1996",
  },
  {
    id: "5F9R",
    button: "Scissors for DNA",
    title: "Cas9 cuts where its guide tells it to",
    text: "Cas9 is a protein that bacteria use against viruses. It carries a piece of RNA as a guide. Where the guide matches the DNA, Cas9 cuts. By changing the guide, researchers can choose the place.",
    label: "The protein Cas9 around a strand of guide RNA, which is paired with DNA.",
    parts: [
      { name: "DNA", chains: ["C", "D"], colour: "on-night" },
      { name: "Guide RNA", chains: ["A"], colour: "crimson-light" },
      { name: "Cas9", chains: ["B"], colour: "certain-3" },
    ],
    measuredBy: "Jiang and others, 2016",
  },
];

/** We host the files ourselves, unchanged. */
export const modelUrlOf = ({ id }: Molecule) => `/structures/${id.toLowerCase()}.bcif.gz`;
