import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ArrowRight } from "@/components/icons";
import { LoadFailed } from "@/components/page-message";
import { PageLoading } from "@/components/page-loading";
import { SourceSection } from "@/components/source-list";
import { getCondition } from "@/lib/api/server";
import { formatCount, plural } from "@/lib/format";

type Props = PageProps<"/condition/[key]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getCondition(decodeURIComponent((await params).key));
  if (!result.ok) return { title: "Condition" };
  const { name } = result.data.condition;
  return { title: name, description: `Genes with variants reported for ${name} in ClinVar.` };
}

export default function ConditionPage({ params }: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Condition params={params} />
    </Suspense>
  );
}

async function Condition({ params }: Pick<Props, "params">) {
  const result = await getCondition(decodeURIComponent((await params).key));
  if (!result.ok) return <LoadFailed {...result} />;
  const { condition, genes, geneCount, sources } = result.data;

  return (
    <>
      <div className="shell section-space">
        <h1 className="max-w-5xl animate-rise title-xl wrap-break-word">{condition.name}</h1>
        <p className="mt-6 max-w-2xl lead text-ink-soft">
          ClinVar has variants reported for this condition in {plural(geneCount, "gene")}. A report
          doesn’t prove that the gene causes it.
        </p>
        {genes.length > 0 && (
          <ul className="mt-12 border-t border-ink">
            {genes.map(({ symbol, name, variantCount, pathogenicCount }) => (
              <li key={symbol} className="border-b border-line">
                <Link
                  href={`/gene/${symbol}?condition=${encodeURIComponent(condition.key)}#variants`}
                  prefetch={false}
                  className="group grid items-baseline gap-x-6 gap-y-1 py-5 sm:grid-cols-[10rem_1fr_16rem_1.25rem]"
                >
                  <span className="text-2xl font-medium tracking-tight transition-colors group-hover:text-crimson">
                    {symbol}
                  </span>
                  <span className="text-ink-soft">{name}</span>
                  <span>
                    {plural(variantCount, "variant")}
                    <span className="block text-ink-soft">
                      {formatCount(pathogenicCount)} pathogenic or likely
                    </span>
                  </span>
                  <ArrowRight className="size-5 self-center text-crimson transition-transform group-hover:translate-x-1 max-sm:hidden" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {geneCount > genes.length && (
          <p className="mt-6 text-ink-soft">
            The first {genes.length} of {formatCount(geneCount)} genes are shown.
          </p>
        )}
      </div>
      <SourceSection sources={sources} />
    </>
  );
}
