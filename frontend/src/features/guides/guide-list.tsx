import Link from "next/link";

import { ArrowRight } from "@/components/icons";
import { Reveal } from "@/components/reveal";
import { GUIDES } from "./guides";

export function GuideList({ as: Heading }: { as: "h2" | "h3" }) {
  return (
    <Reveal as="ul" each className="border-t border-ink">
      {GUIDES.map(({ href, title, summary }) => (
        <li key={href} className="row-line border-b border-line">
          <Link
            href={href}
            className="group grid items-center gap-x-10 gap-y-2 py-6 sm:grid-cols-[1fr_auto] sm:py-7"
          >
            <span>
              <Heading className="title-md transition-colors group-hover:text-crimson">
                {title}
              </Heading>
              <span className="mt-2 block text-ink-soft">{summary}</span>
            </span>
            <ArrowRight className="size-5 text-crimson transition-transform group-hover:translate-x-1 max-sm:hidden" />
          </Link>
        </li>
      ))}
    </Reveal>
  );
}
