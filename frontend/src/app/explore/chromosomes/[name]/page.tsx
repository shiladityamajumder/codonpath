import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LoadFailed, PageMessage } from "@/components/page-message";
import { PageLoading } from "@/components/page-loading";
import { SourceSection } from "@/components/source-list";
import { PageLinks, PartLinks } from "@/features/explore/list-links";
import {
  chromosomeHref,
  CHROMOSOMES,
  pageHref,
  readName,
  readPage,
} from "@/features/explore/lists";
import { listGenes } from "@/lib/api/server";
import { formatCount, plural } from "@/lib/format";

type Props = PageProps<"/explore/chromosomes/[name]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const name = readName(CHROMOSOMES, (await params).name);
  if (!name) return { title: "Chromosome" };
  const page = readPage((await searchParams).page);
  return {
    alternates: { canonical: pageHref(chromosomeHref(name), page) },
    title: `Genes on chromosome ${name}${page > 1 ? `, page ${page}` : ""}`,
    description: `The genes on human chromosome ${name}, in the order in which they lie on it.`,
  };
}

export default function ChromosomePage(props: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Chromosome {...props} />
    </Suspense>
  );
}

async function Chromosome({ params, searchParams }: Props) {
  const name = readName(CHROMOSOMES, (await params).name);
  if (!name) {
    return (
      <PageMessage title="We couldn’t find that">
        We have lists for chromosomes 1 to 22, X and Y.
      </PageMessage>
    );
  }
  const result = await listGenes(name, readPage((await searchParams).page));
  if (!result.ok) return <LoadFailed {...result} />;
  const { genes, total, page, pageCount, sources } = result.data;

  return (
    <>
      <div className="shell section-space">
        <h1 className="max-w-4xl animate-rise title-xl">Genes on chromosome {name}</h1>
        <p className="mt-6 mb-10 max-w-2xl lead text-ink-soft">
          {formatCount(total)} genes, in the order in which they lie on it. A few genes, such as
          ABO, have no agreed place and are not in these lists.
        </p>
        <PartLinks
          label="Genes by chromosome"
          links={CHROMOSOMES.map((item) => ({ name: item, href: chromosomeHref(item) }))}
          current={name}
        />
        <ul className="mt-12 border-t border-ink">
          {genes.map(({ symbol, name: fullName, start, variantCount, pathogenicCount }) => (
            <li key={symbol} className="border-b border-line">
              <Link
                href={`/gene/${encodeURIComponent(symbol)}`}
                prefetch={false}
                className="group grid items-baseline gap-x-6 gap-y-1 py-4 sm:grid-cols-[9rem_1fr_13rem_12rem]"
              >
                <span className="text-lg font-medium tracking-tight transition-colors group-hover:text-crimson">
                  {symbol}
                </span>
                <span className="min-w-0 text-ink-soft">{fullName}</span>
                <span className="text-teal tabular-nums">from letter {formatCount(start)}</span>
                <span>
                  {plural(variantCount, "variant")}
                  {pathogenicCount > 0 && (
                    <span className="block text-ink-soft">
                      {formatCount(pathogenicCount)} pathogenic or likely
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <PageLinks href={chromosomeHref(name)} page={page} count={pageCount} />
      </div>
      <SourceSection sources={sources} />
    </>
  );
}
