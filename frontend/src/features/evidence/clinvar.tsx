import Link from "next/link";

import { ExternalLink } from "@/components/external-link";
import { Section } from "@/components/section";
import type { ClinvarAnswer, VariantDetail } from "@/lib/api/client";
import { formatDate, plural } from "@/lib/format";
import { Stars } from "./stars";

const KIND_TITLES: Record<ClinvarAnswer["kind"], string> = {
  germline: "Inherited",
  somatic_impact: "In tumours: clinical impact",
  oncogenicity: "In tumours: does it drive cancer?",
};

const SHOWN_AT_FIRST = 20;

/** What ClinVar says. The three kinds answer different questions, so they are never mixed. */
export function ClinvarSection({ variant }: { variant: VariantDetail }) {
  return (
    <Section
      first
      title="What ClinVar says"
      intro="ClinVar collects reports from laboratories and expert groups. Stars show how well a report was reviewed, not how serious it is."
    >
      {variant.clinvar.length === 0 ? (
        <p className="lead">
          ClinVar has no classification for this change. That doesn’t mean it is harmless. It means
          that nobody has reported an answer there.
        </p>
      ) : (
        <div className="space-y-14">
          {variant.clinvar.map((answer) => (
            <Answer key={answer.kind} answer={answer} />
          ))}
        </div>
      )}
      {variant.clinvarId && (
        <p className="mt-8">
          <ExternalLink
            href={`https://www.ncbi.nlm.nih.gov/clinvar/variation/${variant.clinvarId}/`}
          >
            Read the full record at ClinVar
          </ExternalLink>
        </p>
      )}
    </Section>
  );
}

function Answer({ answer }: { answer: ClinvarAnswer }) {
  const { conditions } = answer;
  return (
    <div>
      <h3 className="text-ink-soft">{KIND_TITLES[answer.kind]}</h3>
      <p className="mt-1 title-lg first-letter:uppercase">{answer.classification}</p>
      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars count={answer.stars} />
        <span className="first-letter:uppercase">{answer.reviewStatus}</span>
      </p>
      <p className="mt-1 text-ink-soft">
        {[
          answer.submitterCount && plural(answer.submitterCount, "submitter"),
          answer.lastEvaluated && `last checked on ${formatDate(answer.lastEvaluated)}`,
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
      {conditions.length > 0 && (
        <>
          <h4 className="mt-8 font-medium">Reported for</h4>
          <Conditions items={conditions.slice(0, SHOWN_AT_FIRST)} />
          {conditions.length > SHOWN_AT_FIRST && (
            <details className="group">
              <summary className="min-h-11 py-3 font-medium group-open:hidden">
                <span className="text-link">
                  Show {plural(conditions.length - SHOWN_AT_FIRST, "more condition")}
                </span>
              </summary>
              <Conditions items={conditions.slice(SHOWN_AT_FIRST)} isMore />
            </details>
          )}
        </>
      )}
    </div>
  );
}

function Conditions({ items, isMore }: { items: ClinvarAnswer["conditions"]; isMore?: boolean }) {
  return (
    <ul className={`gap-x-8 sm:columns-2 ${isMore ? "" : "mt-3 border-t border-line"}`}>
      {items.map(({ key, name }) => (
        <li key={key} className="break-inside-avoid border-b border-line">
          <Link
            href={`/condition/${encodeURIComponent(key)}`}
            prefetch={false}
            className="block py-3 wrap-anywhere transition-colors hover:text-crimson"
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
