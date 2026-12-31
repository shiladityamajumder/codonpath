import Link from "next/link";

import { Reveal } from "@/components/reveal";
import type { ExploreOverview } from "@/lib/api/server";

/** Well-known conditions, grouped by the part of the body or of life that they are about. */
export function Topics({ topics }: Pick<ExploreOverview, "topics">) {
  return (
    <Reveal each className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
      {topics.map(({ title, conditions }) => (
        <section key={title}>
          <h2 className="title-md">{title}</h2>
          <ul className="mt-5 border-t border-ink">
            {conditions.map(({ key, name, summary, gene }) => (
              <li key={key} className="row-line border-b border-line">
                <Link
                  href={`/condition/${encodeURIComponent(key)}`}
                  prefetch={false}
                  className="group flex items-baseline justify-between gap-4 py-4"
                >
                  <span>
                    <span className="block text-lg font-medium tracking-tight transition-colors group-hover:text-crimson">
                      {name}
                    </span>
                    <span className="mt-0.5 block text-ink-soft">{summary}</span>
                  </span>
                  {gene && (
                    <span className="shrink-0 text-sm text-teal">
                      <span className="sr-only">Gene </span>
                      {gene}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Reveal>
  );
}
