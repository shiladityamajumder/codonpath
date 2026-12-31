import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LoadFailed, PageMessage } from "@/components/page-message";
import { PageLoading } from "@/components/page-loading";
import { SourceSection } from "@/components/source-list";
import { PageLinks, PartLinks } from "@/features/explore/list-links";
import { LETTERS, letterHref, pageHref, readName, readPage } from "@/features/explore/lists";
import { listConditions } from "@/lib/api/server";
import { formatCount } from "@/lib/format";

type Props = PageProps<"/explore/conditions/[letter]">;

const label = (letter: string) => (letter === "other" ? "0–9" : letter);

const titleOf = (letter: string) =>
  letter === "other"
    ? "Conditions that start with a number"
    : `Conditions that start with ${letter}`;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const letter = readName(LETTERS, (await params).letter);
  if (!letter) return { title: "Conditions" };
  const page = readPage((await searchParams).page);
  return {
    alternates: { canonical: pageHref(letterHref(letter), page) },
    title: page > 1 ? `${titleOf(letter)}, page ${page}` : titleOf(letter),
    description: "Diseases and traits named in ClinVar, with the genes they are reported in.",
  };
}

export default function ConditionsPage(props: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Conditions {...props} />
    </Suspense>
  );
}

async function Conditions({ params, searchParams }: Props) {
  const letter = readName(LETTERS, (await params).letter);
  if (!letter) {
    return <PageMessage title="We couldn’t find that">There is no such list.</PageMessage>;
  }
  const result = await listConditions(letter, readPage((await searchParams).page));
  if (!result.ok) return <LoadFailed {...result} />;
  const { conditions, total, page, pageCount, sources } = result.data;

  return (
    <>
      <div className="shell section-space">
        <h1 className="max-w-4xl animate-rise title-xl">{titleOf(letter)}</h1>
        <p className="mt-6 mb-10 max-w-2xl lead text-ink-soft">
          {formatCount(total)} diseases and traits, as ClinVar names them. Next to each are the
          genes it is reported in.
        </p>
        <PartLinks
          label="Conditions by first letter"
          links={LETTERS.map((item) => ({ name: label(item), href: letterHref(item) }))}
          current={label(letter)}
        />
        <ul className="mt-12 border-t border-ink">
          {conditions.map(({ key, name, genes, geneCount }) => (
            <li key={key} className="border-b border-line">
              <Link
                href={`/condition/${encodeURIComponent(key)}`}
                prefetch={false}
                className="group grid items-baseline gap-x-8 gap-y-1 py-4 sm:grid-cols-[1fr_16rem]"
              >
                <span className="min-w-0 text-lg wrap-anywhere transition-colors group-hover:text-crimson">
                  {name}
                </span>
                <span className="text-teal">
                  {genes.join(", ")}
                  {geneCount > genes.length && ` and ${formatCount(geneCount - genes.length)} more`}
                  {geneCount === 0 && <span className="text-ink-soft">No gene named</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <PageLinks href={letterHref(letter)} page={page} count={pageCount} />
      </div>
      <SourceSection sources={sources} />
    </>
  );
}
