import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ArrowRight } from "@/components/icons";
import { Section } from "@/components/section";
import { GuideSources, type GuideSource } from "./guide-sources";
import { guideAt, GUIDES, type GuideInfo } from "./guides";
import { Quiz, type Question } from "./quiz";

type Props = {
  href: GuideInfo["href"];
  lead: string;
  /** The drawing below the title. */
  opening: ReactNode;
  children: ReactNode;
  questions: Question[];
  links: { href: string; name: string }[];
  sources: GuideSource[];
  checkedOn: string;
};

export function guideMetadata(href: GuideInfo["href"]): Metadata {
  const { title, summary } = guideAt(href);
  return { title, description: `${summary} A short guide for students and teachers.` };
}

/** What every guide has in common: the title, and after the chapters the questions and sources. */
export function Guide({
  href,
  lead,
  opening,
  children,
  questions,
  links,
  sources,
  checkedOn,
}: Props) {
  const following = GUIDES[(GUIDES.indexOf(guideAt(href)) + 1) % GUIDES.length];
  return (
    <article>
      <div className="reading-line" aria-hidden />
      <div className="shell pt-12 pb-20 lg:pt-20 lg:pb-28">
        <h1 className="max-w-5xl animate-rise title-xl">{guideAt(href).title}</h1>
        <p className="mt-6 mb-14 max-w-2xl animate-rise lead text-ink-soft [animation-delay:0.08s]">
          {lead}
        </p>
        {opening}
      </div>

      {children}

      <Section title="Check what you remember">
        <Quiz questions={questions} />
      </Section>

      <Section title="Look further">
        <ul className="border-t border-line">
          {[...links, { href: following.href, name: `Next guide: ${following.title}` }].map(
            (link) => (
              <li key={link.href} className="row-line border-b border-line">
                <Link
                  href={link.href}
                  className="group flex items-center justify-between gap-6 py-5 text-xl font-medium tracking-tight transition-colors hover:text-crimson"
                >
                  {link.name}
                  <ArrowRight className="size-5 shrink-0 text-crimson transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ),
          )}
        </ul>
      </Section>

      <GuideSources sources={sources} checkedOn={checkedOn} />
    </article>
  );
}

/** The running text of a chapter. */
export function Text({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`grid max-w-2xl gap-5 lead ${className}`}>{children}</div>;
}
