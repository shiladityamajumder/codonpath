import { ExternalLink } from "@/components/external-link";
import { Section } from "@/components/section";
import { formatDate } from "@/lib/format";

export type GuideSource = { name: string; about: string; href: string };

type Props = { sources: GuideSource[]; checkedOn: string; subject?: "guide" | "page" };

export function GuideSources({ sources, checkedOn, subject = "guide" }: Props) {
  return (
    <Section
      title="Sources"
      intro={`We last compared this ${subject} with its sources on ${formatDate(checkedOn)}.`}
    >
      <ul className="border-t border-line">
        {sources.map(({ name, about, href }) => (
          <li key={href} className="border-b border-line py-4">
            <ExternalLink href={href}>{name}</ExternalLink>
            <p className="mt-1 text-ink-soft">{about}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
