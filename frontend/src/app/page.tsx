import { CodonChange } from "@/components/codon-change";
import { SearchBox } from "@/features/search/search-box";
import { SITE_TAGLINE } from "@/lib/site";

export default function HomePage() {
  return (
    <div className="grid gap-14 lg:grid-cols-[3fr_2fr] lg:items-center">
      <div>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          {SITE_TAGLINE}
        </h1>
        <p className="mt-5 mb-10 max-w-prose text-lg text-ink-soft">
          Follow a genetic variant from DNA to protein, one step at a time.
        </p>
        <SearchBox />
      </div>
      <CodonChange />
    </div>
  );
}
