import type { SearchResult, Suggestion } from "@/lib/api/client";

export const KIND_LABELS: Record<Suggestion["kind"], string> = {
  gene: "Gene",
  variant: "Variant",
  rsid: "Variant",
  protein: "Protein",
  condition: "Condition",
};

const ROUTES: Record<Suggestion["kind"], string> = {
  gene: "gene",
  variant: "variant",
  rsid: "variant",
  protein: "protein",
  condition: "condition",
};

/** The page for a search result. */
export function pageFor({ kind, identifier }: Pick<Suggestion, "kind" | "identifier">): string {
  return `/${ROUTES[kind]}/${encodeURIComponent(identifier)}`;
}

/** The result to open at once: the text has one exact meaning, and it leads to one page. */
export function onlyAnswer({ interpretations, suggestions }: SearchResult): string | null {
  const [exact, ...otherMeanings] = interpretations;
  if (!exact || otherMeanings.length > 0) return null;
  if (exact.kind === "protein_change" || exact.kind === "dna_change") {
    const [variant, ...others] = suggestions;
    return variant && others.length === 0 ? pageFor(variant) : null;
  }
  return pageFor({ kind: exact.kind, identifier: exact.identifier });
}
