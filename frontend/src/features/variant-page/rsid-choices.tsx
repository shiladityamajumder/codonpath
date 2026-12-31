import Link from "next/link";

import { ArrowRight } from "@/components/icons";
import { SourceSection } from "@/components/source-list";
import type { RsidResult } from "@/lib/api/client";
import { plural } from "@/lib/format";

/** One rsID names a place in the DNA, and several letters can appear there. */
export function RsidChoices({ result }: { result: RsidResult }) {
  const { rsid, alleles, liveLookup } = result;
  return (
    <>
      <div className="shell section-space">
        <h1 className="title-xl">{rsid}</h1>
        <p className="mt-6 max-w-2xl lead text-ink-soft">
          An rsID marks a place in the DNA. {plural(alleles.length, "change is", "changes are")}{" "}
          known here. Choose one.
        </p>
        <ul className="mt-12 border-t border-ink">
          {alleles.map(({ id, ref, alt, geneSymbol, hgvsP, germline, origin }) => {
            const content = (
              <>
                <span className="font-mono text-2xl font-medium wrap-anywhere">
                  {ref} → <span className="text-crimson">{alt}</span>
                </span>
                <span className="text-lg">{[geneSymbol, hgvsP].filter(Boolean).join(" ")}</span>
                <span className="text-ink-soft">
                  {germline
                    ? `ClinVar: ${germline.classification}`
                    : origin === "calculated"
                      ? "Not in ClinVar. We calculated its effect."
                      : origin === "ensembl"
                        ? "Known to Ensembl. We have no page for it."
                        : "No ClinVar answer for inherited changes"}
                </span>
              </>
            );
            const row =
              "grid items-center gap-x-6 gap-y-1 py-6 sm:grid-cols-[1fr_1fr_1.5fr_1.25rem]";
            return (
              <li key={id} className="border-b border-line">
                {origin === "ensembl" ? (
                  <div className={row}>{content}</div>
                ) : (
                  <Link href={`/variant/${id}`} className={`group ${row}`}>
                    {content}
                    <ArrowRight className="size-5 text-crimson transition-transform group-hover:translate-x-1 max-sm:hidden" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {liveLookup === "unavailable" && (
          <p className="mt-6 text-ink-soft">
            We couldn’t reach Ensembl just now, so other changes may be missing.
          </p>
        )}
      </div>
      <SourceSection sources={result.sources} />
    </>
  );
}
