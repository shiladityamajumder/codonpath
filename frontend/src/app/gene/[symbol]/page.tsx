import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ExternalLink } from "@/components/external-link";
import { Facts } from "@/components/facts";
import { LoadFailed } from "@/components/page-message";
import { PageLoading } from "@/components/page-loading";
import { Section } from "@/components/section";
import { SourceSection } from "@/components/source-list";
import { ExonMap } from "@/features/gene-map/exon-map";
import { getVariantLanes } from "@/features/gene-map/load-lanes";
import { VariantExplorer } from "@/features/gene-map/variant-explorer";
import type { GeneDetail } from "@/lib/api/client";
import { getCondition, getFirstVariants, getGene } from "@/lib/api/server";
import { formatCount } from "@/lib/format";

type Props = PageProps<"/gene/[symbol]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getGene(decodeURIComponent((await params).symbol));
  if (!result.ok) return { title: "Gene" };
  const { symbol, name } = result.data;
  return {
    // An older name leads to the same page.
    alternates: { canonical: `/gene/${encodeURIComponent(symbol)}` },
    title: `${symbol}, ${name}`,
    description: `The human gene ${symbol} (${name}): its exons, its protein and its known variants.`,
  };
}

export default function GenePage(props: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gene {...props} />
    </Suspense>
  );
}

async function Gene({ params, searchParams }: Props) {
  const wanted = decodeURIComponent((await params).symbol);
  const query = (await searchParams).condition;
  const key = typeof query === "string" ? query : null;

  const [gene, lanes, variants, condition] = await Promise.all([
    getGene(wanted),
    getVariantLanes(wanted),
    getFirstVariants(wanted, key),
    key ? getCondition(key) : null,
  ]);
  if (!gene.ok) return <LoadFailed {...gene} />;
  if (!lanes.ok) return <LoadFailed {...lanes} />;
  if (!variants.ok) return <LoadFailed {...variants} />;

  const { symbol, name, transcripts, sources } = gene.data;
  const [main] = transcripts;
  return (
    <>
      <div className="shell pt-12 pb-16 lg:pt-20 lg:pb-24">
        <h1 className="animate-rise title-xl">{symbol}</h1>
        <p className="mt-4 max-w-2xl lead text-ink-soft first-letter:uppercase">{name}</p>
        {main && (
          <div className="mt-14">
            <ExonMap transcript={main} />
          </div>
        )}
      </div>

      {lanes.data.total > 0 ? (
        <VariantExplorer
          key={key}
          symbol={symbol}
          lanes={lanes.data}
          firstPage={variants.data}
          condition={condition?.ok ? condition.data.condition : null}
        />
      ) : (
        <NoVariants symbol={symbol} isPlaced={main?.start != null} />
      )}

      <About gene={gene.data} />
      <SourceSection sources={mergeSources(sources, variants.data.sources)} />
    </>
  );
}

/** We may have no variants because there are none, or because we can't place them. */
function NoVariants({ symbol, isPlaced }: { symbol: string; isPlaced: boolean }) {
  return (
    <div className="bg-night text-on-night">
      <div className="shell section-space">
        <h2 className="max-w-3xl title-lg">
          {isPlaced ? `No known variants in ${symbol}` : `We can’t show variants in ${symbol}`}
        </h2>
        <p className="mt-6 mb-6 max-w-2xl lead text-on-night-soft">
          {isPlaced
            ? "ClinVar has no small variants with exact letters that we could match to this gene."
            : "We have no reference transcript with a position for this gene, so we can’t match variants to it. ClinVar may still list some."}
        </p>
        <ExternalLink
          href={`https://www.ncbi.nlm.nih.gov/clinvar/?term=${encodeURIComponent(`${symbol}[gene]`)}`}
        >
          Look for {symbol} at ClinVar
        </ExternalLink>
      </div>
    </div>
  );
}

function About({ gene }: { gene: GeneDetail }) {
  const [main] = gene.transcripts;
  const protein = main?.protein;
  const place =
    main?.chromosome && main.start && main.end
      ? `Chromosome ${main.chromosome}, ${formatCount(main.start)} to ${formatCount(main.end)} (${gene.genomeBuild})`
      : null;
  return (
    <Section title={`About ${gene.symbol}`}>
      <Facts
        facts={[
          [
            "Protein",
            protein && (
              <Link href={`/protein/${protein.accession}`} className="text-link">
                {protein.name}
              </Link>
            ),
          ],
          ["Length", main?.proteinLength && `${formatCount(main.proteinLength)} amino acids`],
          ["Kind of gene", gene.locusGroup],
          ["Location", gene.cytogeneticLocation],
          ["Position", place],
          [
            "Read from",
            main?.strand && (main.strand === 1 ? "The forward strand" : "The reverse strand"),
          ],
          ["Transcript", main && <span className="font-mono text-[0.95em]">{main.refseqId}</span>],
          ["Other names", gene.aliases.map(({ alias }) => alias).join(", ")],
          ["HGNC", gene.hgncId],
          ["Ensembl", gene.ensemblId],
        ]}
      />
    </Section>
  );
}

function mergeSources(...lists: GeneDetail["sources"][]) {
  return [...new Map(lists.flat().map((item) => [item.source, item])).values()];
}
