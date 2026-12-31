export type GuideInfo = {
  href: `/learn/${string}`;
  title: string;
  summary: string;
  /** The variant that the guide follows. Its page links back to the guide. */
  variantId?: string;
};

/** The guides that exist. The Learn page and the home page list them in this order. */
export const GUIDES: GuideInfo[] = [
  {
    href: "/learn/sickle-cell",
    title: "How one letter causes sickle cell disease",
    summary: "One letter is swapped in HBB, and blood cells change their shape.",
    variantId: "11-5227002-T-A",
  },
  {
    href: "/learn/cystic-fibrosis",
    title: "How three missing letters cause cystic fibrosis",
    summary: "CFTR loses one amino acid, and the protein never gets to its place.",
    variantId: "7-117559590-ATCT-A",
  },
  {
    href: "/learn/brca1",
    title: "How two missing letters raise the risk of cancer",
    summary: "The reading of BRCA1 shifts. That changes a risk, not a fate.",
    variantId: "17-43124027-ACT-A",
  },
  {
    href: "/learn/milk",
    title: "Why some adults can drink milk",
    summary: "A letter outside the lactase gene decides whether the gene stays on.",
    variantId: "2-135851076-G-A",
  },
  {
    href: "/learn/silent-changes",
    title: "Why many DNA changes do nothing",
    summary: "The genetic code has spare words. Sometimes a silent change still matters.",
    variantId: "11-5227001-C-T",
  },
  {
    href: "/learn/uncertain-results",
    title: "What an uncertain test result means",
    summary: "How experts judge a variant, and why the answer is often “we don’t know yet”.",
  },
];

export function guideAt(href: GuideInfo["href"]): GuideInfo {
  const guide = GUIDES.find((item) => item.href === href);
  if (!guide) throw new Error(`There is no guide at ${href}`);
  return guide;
}

export const guideAbout = (variantId: string) =>
  GUIDES.find((guide) => guide.variantId === variantId);
