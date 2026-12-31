import type { Metadata } from "next";
import Link from "next/link";

import { ArrowRight } from "@/components/icons";
import { GUIDES } from "@/features/guides/guides";

export const metadata: Metadata = {
  title: "Learn",
  description: "Short guides that follow one real DNA change from the gene to the body.",
};

export default function LearnPage() {
  return (
    <div className="shell section-space">
      <h1 className="max-w-4xl title-xl">Learn genetics from real changes</h1>
      <p className="mt-6 max-w-2xl lead text-ink-soft">
        Each guide follows one change in DNA and shows what it does in the body. You can try every
        step yourself.
      </p>
      <ul className="mt-14 border-t border-ink sm:mt-20">
        {GUIDES.map(({ href, title, summary }) => (
          <li key={href} className="border-b border-line">
            <Link
              href={href}
              className="group grid items-center gap-x-10 gap-y-3 py-8 sm:grid-cols-[1fr_auto] sm:py-10"
            >
              <span>
                <span className="block title-lg transition-colors group-hover:text-crimson">
                  {title}
                </span>
                <span className="mt-3 block lead text-ink-soft">{summary}</span>
              </span>
              <ArrowRight className="size-7 text-crimson transition-transform group-hover:translate-x-1 max-sm:hidden" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-ink-soft">This is our first guide. More will follow.</p>
    </div>
  );
}
