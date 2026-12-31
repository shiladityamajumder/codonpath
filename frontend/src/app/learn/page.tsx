import type { Metadata } from "next";

import { GuideList } from "@/features/guides/guide-list";

export const metadata: Metadata = {
  title: "Learn",
  description: "Short guides that follow one real DNA change from the gene to the body.",
};

export default function LearnPage() {
  return (
    <div className="shell section-space">
      <h1 className="max-w-4xl title-xl">Learn genetics from real changes</h1>
      <p className="mt-6 max-w-2xl lead text-ink-soft">
        Each guide answers one question with real data, and you can try things yourself. Start
        anywhere.
      </p>
      <div className="mt-14 sm:mt-20">
        <GuideList as="h2" />
      </div>
    </div>
  );
}
