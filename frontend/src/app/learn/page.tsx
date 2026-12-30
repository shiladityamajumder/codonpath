import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Learn" };

export default function LearnPage() {
  return (
    <ComingSoon title="Learn">
      We are writing short, interactive guides to how DNA becomes protein.
    </ComingSoon>
  );
}
