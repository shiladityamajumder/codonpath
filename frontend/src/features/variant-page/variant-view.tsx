import Link from "next/link";

import { ExternalLink } from "@/components/external-link";
import { Facts } from "@/components/facts";
import { Section } from "@/components/section";
import { SourceSection } from "@/components/source-list";
import { ChemistrySection } from "@/features/evidence/chemistry";
import { ClinvarSection } from "@/features/evidence/clinvar";
import { Stars } from "@/features/evidence/stars";
import { VariantStory } from "@/features/variant-story/variant-story";
import { CONSEQUENCES, explain } from "@/features/variant-story/wording";
import type { VariantDetail, VariantEffect } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

const KINDS: Record<VariantDetail["kind"], string> = {
  single_nucleotide: "One letter swapped",
  deletion: "Letters removed",
  insertion: "Letters added",
  duplication: "Letters repeated",
  indel: "Letters removed and added",
  microsatellite: "Short repeat changed",
  inversion: "Letters turned around",
  other: "Other",
};

export function VariantView({ variant }: { variant: VariantDetail }) {
  const [effect, ...others] = variant.effects;
  return (
    <>
      <Opening variant={variant} effect={effect} />
      {effect && (effect.reading || effect.place) && (
        <div className="bg-night text-on-night">
          <div className="shell section-space">
            <VariantStory
              effect={effect}
              title={effect.reading ? "The change, step by step" : "Where the change is"}
            />
          </div>
        </div>
      )}
      <ClinvarSection variant={variant} />
      {effect?.substitution && <ChemistrySection substitution={effect.substitution} />}
      <Names variant={variant} effect={effect} />
      {others.length > 0 && <OtherEffects effects={others} />}
      {effect?.protein && <ProteinSection protein={effect.protein} />}
      <SourceSection sources={variant.sources} />
    </>
  );
}

function Opening({ variant, effect }: { variant: VariantDetail; effect?: VariantEffect }) {
  const answer = effect && explain(effect);
  return (
    <div className="shell grid gap-x-10 gap-y-12 pt-12 pb-16 lg:grid-cols-12 lg:pt-20 lg:pb-24">
      <div className="lg:col-span-8">
        <p className="flex flex-wrap items-baseline gap-x-3 text-lg">
          {effect && (
            <Link href={`/gene/${effect.geneSymbol}`} className="font-medium text-link">
              {effect.geneSymbol}
            </Link>
          )}
          <span className="font-mono text-base wrap-anywhere text-ink-soft">
            {effect?.hgvsP ?? effect?.hgvsC ?? variant.id}
          </span>
        </p>
        <h1 className="mt-5 animate-rise title-xl">{answer?.title ?? "A change in the DNA"}</h1>
        <p className="mt-6 max-w-2xl lead text-ink-soft">
          {answer?.detail ??
            "This change isn’t in one of the genes we can read, so we can’t say what it does."}
        </p>
        {effect?.proteinChangeCheck === "differs" && (
          <p className="mt-6 max-w-2xl border-l-2 border-ink pl-4">
            Not confirmed: ClinVar gives this protein change, but our own calculation reaches a
            different one.
          </p>
        )}
      </div>

      <aside className="self-end border-t border-ink pt-5 lg:col-span-4">
        <h2 className="text-ink-soft">ClinVar’s answer</h2>
        {variant.clinvar.length > 0 ? (
          <>
            <p className="mt-1 text-2xl font-medium tracking-tight first-letter:uppercase">
              {variant.clinvar[0].classification}
            </p>
            <p className="mt-2 flex items-center gap-2 text-ink-soft">
              <Stars count={variant.clinvar[0].stars} />
              {variant.clinvar[0].kind === "germline" ? "for the inherited change" : "in tumours"}
            </p>
          </>
        ) : (
          <>
            <p className="mt-1 text-2xl font-medium tracking-tight">None yet</p>
            <p className="mt-2 text-ink-soft">
              {variant.origin === "calculated"
                ? "This change isn’t in ClinVar. We calculated what it does to the protein."
                : "No classification has been reported."}
            </p>
          </>
        )}
      </aside>
    </div>
  );
}

function Names({ variant, effect }: { variant: VariantDetail; effect?: VariantEffect }) {
  const { chromosome, position, ref, alt, genomeBuild, rsid, kind } = variant;
  const mono = (text: string | null | undefined) =>
    text && <span className="font-mono text-[0.95em]">{text}</span>;
  return (
    <Section title="Names and location">
      <Facts
        facts={[
          ["Gene", effect && `${effect.geneSymbol}, ${effect.geneName}`],
          ["Kind of change", KINDS[kind]],
          ["Effect", effect && CONSEQUENCES[effect.consequence]],
          ["rsID", mono(rsid)],
          ["DNA name", effect?.hgvsC && mono(`${effect.transcriptId}:${effect.hgvsC}`)],
          ["Protein name", mono(effect?.hgvsP)],
          ["Position", `Chromosome ${chromosome}, ${formatCount(position)} (${genomeBuild})`],
          ["Letters", mono(`${shorten(ref)} → ${shorten(alt)}`)],
        ]}
      />
      {effect?.strand === -1 && (
        <p className="mt-5 max-w-2xl text-ink-soft">
          {effect.geneSymbol} is read from the opposite strand of the chromosome. That is why the
          letters here pair with the ones in the drawing, instead of matching them.
        </p>
      )}
    </Section>
  );
}

function OtherEffects({ effects }: { effects: VariantEffect[] }) {
  return (
    <Section
      title="Also reported in"
      intro="The same change can touch more than one gene or transcript."
    >
      <ul className="border-t border-line">
        {effects.map((effect) => (
          <li
            key={effect.transcriptId}
            className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[11rem_1fr]"
          >
            <span>
              <Link href={`/gene/${effect.geneSymbol}`} className="font-medium text-link">
                {effect.geneSymbol}
              </Link>
              <span className="block font-mono text-sm text-ink-soft">{effect.transcriptId}</span>
            </span>
            <span>
              {CONSEQUENCES[effect.consequence]}
              <span className="block font-mono text-sm wrap-anywhere text-ink-soft">
                {[effect.hgvsC, effect.hgvsP].filter(Boolean).join("  ")}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function ProteinSection({ protein }: { protein: NonNullable<VariantEffect["protein"]> }) {
  const { accession, name, length, structure } = protein;
  return (
    <Section title="The protein">
      <p className="text-2xl font-medium tracking-tight">
        <Link href={`/protein/${accession}`} className="text-link">
          {name}
        </Link>
      </p>
      <p className="mt-2 text-ink-soft">
        {formatCount(length)} amino acids, UniProt {accession}
      </p>
      {structure && (
        <p className="mt-6">
          <ExternalLink href={`https://alphafold.ebi.ac.uk/entry/${accession}`}>
            See its predicted 3D shape at AlphaFold
          </ExternalLink>
        </p>
      )}
    </Section>
  );
}

const shorten = (letters: string) =>
  letters.length > 24 ? `${letters.slice(0, 12)}… (${letters.length} letters)` : letters;
