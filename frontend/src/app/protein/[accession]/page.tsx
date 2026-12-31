import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ExternalLink } from "@/components/external-link";
import { Facts } from "@/components/facts";
import { LoadFailed } from "@/components/page-message";
import { PageLoading } from "@/components/page-loading";
import { Reveal } from "@/components/reveal";
import { Section } from "@/components/section";
import { SourceSection } from "@/components/source-list";
import { FeatureTracks } from "@/features/protein/feature-tracks";
import { ProteinShape } from "@/features/protein/protein-shape";
import type { ProteinDetail } from "@/lib/api/client";
import { getProtein } from "@/lib/api/server";
import { formatCount } from "@/lib/format";

type Props = PageProps<"/protein/[accession]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getProtein(decodeURIComponent((await params).accession));
  if (!result.ok) return { title: "Protein" };
  const { name, accession } = result.data;
  return {
    title: `${name} (${accession})`,
    description: `The human protein ${name}: what it does, its parts and its sequence.`,
  };
}

export default function ProteinPage({ params }: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Protein params={params} />
    </Suspense>
  );
}

async function Protein({ params }: Pick<Props, "params">) {
  const result = await getProtein(decodeURIComponent((await params).accession));
  if (!result.ok) return <LoadFailed {...result} />;
  const protein = result.data;
  const { accession, name, length, properties, genes } = protein;
  const [lead, ...more] = protein.function?.split(/\n+/) ?? [];

  return (
    <>
      <div className="shell pt-12 pb-16 lg:pt-20 lg:pb-24">
        <p className="text-lg">
          {genes.length > 0 && "Made by "}
          {genes.map(({ symbol }, index) => (
            <span key={symbol}>
              {index > 0 && ", "}
              <Link href={`/gene/${symbol}`} className="font-medium text-link">
                {symbol}
              </Link>
            </span>
          ))}
        </p>
        <h1 className="mt-5 max-w-5xl animate-rise title-xl hyphens-auto">{name}</h1>
        {lead && <p className="mt-6 max-w-3xl lead text-ink-soft">{lead}</p>}
        {more.length > 0 && (
          <details className="mt-3 max-w-3xl text-ink-soft">
            <summary className="min-h-11 py-2 text-ink">
              <span className="text-link">More about what it does</span>
            </summary>
            {more.map((paragraph) => (
              <p key={paragraph} className="mt-3">
                {paragraph}
              </p>
            ))}
          </details>
        )}
      </div>

      <div className="bg-night text-on-night">
        <Reveal className="shell section-space">
          <h2 className="mb-10 max-w-3xl title-lg">Parts of the protein</h2>
          <FeatureTracks features={protein.features} length={length} />
          <Shape protein={protein} />
        </Reveal>
      </div>

      <Section title="Facts" first>
        <Facts
          facts={[
            ["Length", `${formatCount(length)} amino acids`],
            ["Mass", `${formatCount(protein.massDa)} Da`],
            ["Neutral at", properties && `pH ${properties.isoelectricPoint}`],
            [
              "Water",
              properties &&
                `${waterInWords(properties.averageHydropathy)} (${properties.averageHydropathy})`,
            ],
            [
              "UniProt",
              <ExternalLink key="uniprot" href={`https://www.uniprot.org/uniprotkb/${accession}`}>
                {accession}
              </ExternalLink>,
            ],
          ]}
        />
        <p className="mt-5 text-ink-soft">
          Calculated from the full sequence, before the cell cuts or changes it.
        </p>
      </Section>

      <Section title="Sequence" intro="One letter for each amino acid, in groups of ten.">
        <p className="max-h-96 overflow-y-auto font-mono leading-8" tabIndex={0}>
          {protein.sequence.match(/.{1,10}/g)?.map((group, index) => (
            <span key={index} className="mr-3 inline-block">
              {group}
            </span>
          ))}
        </p>
      </Section>
      <SourceSection sources={protein.sources} />
    </>
  );
}

function Shape({ protein: { accession, name, structure, features } }: { protein: ProteinDetail }) {
  return (
    <section className="mt-20 grid gap-x-10 gap-y-8 border-t border-night-line pt-16 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <h2 className="title-lg">Its predicted shape</h2>
        {structure ? (
          <>
            <p className="mt-6 lead">
              On average, AlphaFold is {structure.meanConfidence.toFixed(0)} out of 100 sure of it.{" "}
              {structure.meanConfidence >= 70
                ? "Some parts can still be less certain."
                : "That is low, so don’t draw conclusions from this shape."}
            </p>
            <p className="mt-4 text-on-night-soft">
              This is a prediction, not an experiment. Inside the body a protein can move, and it
              often works together with others.
            </p>
            <p className="mt-6">
              <ExternalLink href={`https://alphafold.ebi.ac.uk/entry/${accession}`}>
                Open it at AlphaFold
              </ExternalLink>
            </p>
          </>
        ) : (
          <p className="mt-6 lead">AlphaFold has no shape for this protein.</p>
        )}
      </div>
      {structure && (
        <div className="min-w-0 lg:col-span-8">
          <ProteinShape name={name} modelUrl={structure.modelUrl} features={features} />
        </div>
      )}
    </section>
  );
}

/** Close to zero, the parts that avoid water and those that mix with it balance out. */
function waterInWords(averageHydropathy: number): string {
  if (Math.abs(averageHydropathy) < 0.1) return "Balanced on average";
  return averageHydropathy > 0 ? "Avoids it on average" : "Mixes with it on average";
}
