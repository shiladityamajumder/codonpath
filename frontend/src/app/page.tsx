import Link from "next/link";
import { connection } from "next/server";

import { Late } from "@/components/late";
import { Section } from "@/components/section";
import { GenePlayground } from "@/features/gene-playground/gene-playground";
import { GuideList } from "@/features/guides/guide-list";
import { SearchBox } from "@/features/search/search-box";
import { StoryPicker } from "@/features/variant-story/story-picker";
import { getSources, getVariant } from "@/lib/api/server";
import { formatCount } from "@/lib/format";
import { SITE_TAGLINE } from "@/lib/site";

/** One well-known example for each way in which a change can act. */
const EXAMPLES = [
  { id: "11-5227002-T-A", name: "Sickle cell disease" },
  { id: "7-117559590-ATCT-A", name: "Cystic fibrosis" },
  { id: "17-43124027-ACT-A", name: "Breast cancer risk" },
  { id: "1-169549811-C-T", name: "Blood clot risk" },
  { id: "2-135851076-G-A", name: "Milk as an adult" },
];

export default function HomePage() {
  return (
    <>
      <div className="shell grid grid-cols-1 gap-x-16 gap-y-14 pt-12 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pt-20 lg:pb-28">
        <div>
          <h1 className="animate-rise title-xl">{SITE_TAGLINE}</h1>
          <p className="mt-6 mb-10 max-w-md animate-rise lead text-ink-soft [animation-delay:0.08s]">
            Look up any human gene, variant or disease. Or start right here: this is a real gene.
            Pick three letters, change one, and watch the protein.
          </p>
          <div className="relative z-10 animate-rise [animation-delay:0.16s]">
            <SearchBox examples={["BRCA1", "cystic fibrosis", "CFTR G542X", "rs334"]} />
          </div>
          <p className="mt-8 animate-rise [animation-delay:0.24s]">
            Not sure what to look for?{" "}
            <Link href="/explore" className="text-link">
              Explore by topic or chromosome
            </Link>
          </p>
        </div>
        <GenePlayground />
      </div>

      <Late fallback={<div className="h-[44rem] bg-night" />}>
        <Stories />
      </Late>

      <Section
        title="Learn from real changes"
        intro="Short guides for students and teachers. Each one answers a question, and you can try things yourself."
        first
      >
        <GuideList as="h3" />
      </Section>

      <Late>
        <DataSection />
      </Late>

      <div className="bg-crimson text-white">
        <div className="shell grid grid-cols-1 items-end gap-x-16 gap-y-8 py-16 lg:grid-cols-2 lg:py-20">
          <h2 className="title-lg">Know a gene or a variant? Look it up.</h2>
          <SearchBox onCrimson />
        </div>
      </div>
    </>
  );
}

async function Stories() {
  await connection();
  const variants = await Promise.all(EXAMPLES.map(({ id }) => getVariant(id)));
  const stories = EXAMPLES.flatMap((example, index) => {
    const variant = variants[index];
    const effect = variant.ok ? variant.data.effects[0] : undefined;
    return effect ? [{ ...example, effect }] : [];
  });
  if (stories.length === 0) return null;
  return (
    <div className="bg-night text-on-night">
      <div className="shell section-space">
        <StoryPicker title="Follow a real change, step by step" stories={stories} />
      </div>
    </div>
  );
}

async function DataSection() {
  await connection();
  const result = await getSources();
  if (!result.ok) return null;
  const rows = (source: string) =>
    formatCount(result.data.sources.find((item) => item.source === source)?.rowCount ?? 0);
  const numbers = [
    [rows("clinvar"), "variants with a report in ClinVar"],
    [rows("mane"), "reference transcripts from MANE"],
    [rows("uniprot"), "human proteins from UniProt"],
  ];
  return (
    <Section
      title="Real data, with its source"
      intro={
        <>
          Every page names the databases behind it and their versions.{" "}
          <Link href="/data" className="text-ink text-link">
            See all sources
          </Link>
        </>
      }
    >
      <dl className="grid gap-x-8 gap-y-10 sm:grid-cols-3">
        {numbers.map(([number, label]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="mt-3 text-ink-soft">{label}</dt>
            <dd className="text-4xl font-medium tracking-tighter">{number}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
