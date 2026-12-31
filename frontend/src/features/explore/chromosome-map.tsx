"use client";

import Link from "next/link";
import { useState } from "react";

import { ArrowRight } from "@/components/icons";
import { Reveal } from "@/components/reveal";
import type { ChromosomeInfo } from "@/lib/api/server";
import { formatCount } from "@/lib/format";
import { chromosomeHref } from "./lists";
import { shade } from "./shade";

const TALLEST = "18rem";
const ROW = "grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_10rem_9rem]";

type Props = { chromosomes: ChromosomeInfo[]; first: string };

/** All chromosomes to scale. Choosing one shows its best-known genes and where they lie. */
export function ChromosomeMap({ chromosomes, first }: Props) {
  const [chosen, setChosen] = useState(
    () => chromosomes.find(({ name }) => name === first) ?? chromosomes[0],
  );
  const longest = Math.max(...chromosomes.map(({ length }) => length));
  const densest = Math.max(...chromosomes.flatMap(({ genesPerPart }) => genesPerPart));

  return (
    <>
      <Reveal
        each
        role="group"
        aria-label="Choose a chromosome"
        className="grid grid-cols-12 items-end gap-y-6 max-[22rem]:-mx-2 lg:grid-cols-24"
      >
        {chromosomes.map((chromosome) => (
          <button
            key={chromosome.name}
            type="button"
            aria-label={`Chromosome ${chromosome.name}, ${formatCount(chromosome.geneCount)} genes`}
            aria-pressed={chromosome === chosen}
            onClick={() => setChosen(chromosome)}
            className="group flex flex-col items-center gap-2 text-on-night-soft transition-colors hover:text-on-night aria-pressed:text-on-night"
          >
            <span
              className="w-4 rounded-full outline-offset-3 outline-transparent transition-[outline-color] group-hover:outline-2 group-hover:outline-night-line group-aria-pressed:outline-2 group-aria-pressed:outline-crimson-light sm:w-5 seen:animate-grow seen:[animation-delay:var(--delay)]"
              style={{
                height: `calc(${TALLEST} * ${(chromosome.length / longest).toFixed(3)})`,
                background: shade(chromosome.genesPerPart, densest),
              }}
            />
            <span className="min-h-6 pt-1 text-sm">{chromosome.name}</span>
          </button>
        ))}
      </Reveal>
      <p className="mt-6 flex items-center gap-3 text-sm text-on-night-soft">
        Few genes
        <span
          className="h-2 w-24 rounded-full"
          style={{ background: shade([0, densest / 8, densest / 2, densest], densest, "to right") }}
        />
        Many genes
      </p>

      <div className="mt-14 grid gap-x-10 gap-y-8 border-t border-night-line pt-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h3 className="title-lg" aria-live="polite">
            Chromosome {chosen.name}
          </h3>
          <p className="mt-4 max-w-sm text-on-night-soft">
            {Math.round(chosen.length / 1e6)} million letters long, with{" "}
            {formatCount(chosen.geneCount)} genes. The list shows those with the most variants
            reported as pathogenic, and where they lie.
          </p>
          <Link href={chromosomeHref(chosen.name)} className="mt-8 button-main">
            See all {formatCount(chosen.geneCount)} genes
            <ArrowRight />
          </Link>
        </div>
        <div className="min-w-0 lg:col-span-8">
          <p className={`${ROW} pb-3 text-sm text-on-night-soft`} aria-hidden>
            <span>Gene</span>
            <span className="max-sm:hidden">Where it lies</span>
            <span className="text-right">Pathogenic variants</span>
          </p>
          <ul key={chosen.name} className="animate-appear border-t border-night-line">
            {chosen.topGenes.map(({ symbol, name, start, pathogenicCount }) => (
              <li key={symbol} className="row-line border-b border-night-line">
                <Link
                  href={`/gene/${symbol}`}
                  prefetch={false}
                  className={`group items-center py-4 ${ROW}`}
                >
                  <span className="min-w-0">
                    <span className="block text-xl font-medium tracking-tight transition-colors group-hover:text-crimson-light">
                      {symbol}
                    </span>
                    <span className="block text-on-night-soft">{name}</span>
                  </span>
                  <Place at={start / chosen.length} />
                  <span className="text-right tabular-nums">
                    {formatCount(pathogenicCount)}
                    <span className="sr-only"> pathogenic variants</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

/** A small chromosome with a dot where the gene begins. */
function Place({ at }: { at: number }) {
  return (
    <span
      className="relative h-1 rounded-full bg-night-line max-sm:order-last max-sm:col-span-2"
      aria-hidden
    >
      <span
        className="absolute top-1/2 size-3 -translate-1/2 rounded-full bg-teal-light"
        style={{ left: `${(at * 100).toFixed(1)}%` }}
      />
    </span>
  );
}
