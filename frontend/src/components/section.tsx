import type { ReactNode } from "react";

import { Reveal } from "./reveal";

type Props = { title: string; intro?: ReactNode; children: ReactNode; first?: boolean };

/** Heading on the left, content on the right, with a thin line above. */
export function Section({ title, intro, children, first = false }: Props) {
  return (
    <section className="shell">
      <div
        className={`grid gap-x-10 gap-y-8 section-space lg:grid-cols-12 ${first ? "" : "border-t border-ink"}`}
      >
        <Reveal className="lg:col-span-4">
          <h2 className="title-md">{title}</h2>
          {intro && <p className="mt-4 max-w-sm text-ink-soft">{intro}</p>}
        </Reveal>
        <Reveal className="min-w-0 lg:col-span-8">{children}</Reveal>
      </div>
    </section>
  );
}
