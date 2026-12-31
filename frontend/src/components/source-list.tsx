import Link from "next/link";

import type { SourceRef } from "@/lib/api/client";
import { formatDate } from "@/lib/format";
import { Section } from "./section";

export function SourceSection({ sources }: { sources: SourceRef[] }) {
  return (
    <Section title="Sources">
      <ul className="border-t border-line">
        {sources.map(({ source, name, version, releasedOn }) => (
          <li
            key={source}
            className="flex flex-wrap justify-between gap-x-6 border-b border-line py-4"
          >
            <span>{name}</span>
            <span className="text-ink-soft">
              {releasedOn === version && releasedOn ? formatDate(releasedOn) : version}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-ink-soft">
        <Link href="/data" className="text-link">
          How we use each source, and what we can’t know
        </Link>
      </p>
    </Section>
  );
}
