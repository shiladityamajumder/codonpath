import type { SearchResult, Suggestion } from "@/lib/api/client";

export const KIND_LABELS: Record<Suggestion["kind"], string> = {
  gene: "Gene",
  variant: "Variant",
  rsid: "Variant",
  protein: "Protein",
  condition: "Condition",
};

/** The page for a search result, or null if that kind has no page yet. */
export function pageFor({ kind, identifier }: Suggestion): string | null {
  const id = encodeURIComponent(identifier);
  switch (kind) {
    case "gene":
      return `/gene/${id}`;
    case "variant":
    case "rsid":
      return `/variant/${id}`;
    case "protein":
      return `/protein/${id}`;
    case "condition":
      return null; // Planned with the new search page.
  }
}

/** The result to open at once: the text has one exact meaning, and it leads to one page. */
export function onlyAnswer({ interpretations, suggestions }: SearchResult): string | null {
  const [exact, ...otherMeanings] = interpretations;
  if (!exact || otherMeanings.length > 0) return null;
  if (exact.kind === "protein_change") {
    const [variant, ...others] = suggestions;
    return variant && others.length === 0 ? pageFor(variant) : null;
  }
  const { kind, identifier } = exact;
  return pageFor({ kind, identifier, title: identifier, context: null, note: null });
}
