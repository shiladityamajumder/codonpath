import type { Interpretation } from "@/lib/api/client";

export const KIND_LABELS: Record<Interpretation["kind"], string> = {
  gene: "Gene",
  variant: "Variant",
  rsid: "Variant",
  protein: "Protein",
  protein_change: "Protein change",
};

/** The page for a search result, or null if that kind has no page yet. */
export function pageFor({ kind, identifier }: Interpretation): string | null {
  const id = encodeURIComponent(identifier);
  switch (kind) {
    case "gene":
      return `/gene/${id}`;
    case "variant":
    case "rsid":
      return `/variant/${id}`;
    case "protein":
      return `/protein/${id}`;
    case "protein_change":
      // Finding the variant behind a protein change needs the database (phase 4).
      return null;
  }
}
