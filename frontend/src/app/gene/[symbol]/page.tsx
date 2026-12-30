import type { Metadata } from "next";
import { Suspense } from "react";

import { ComingSoon } from "@/components/coming-soon";

type Props = PageProps<"/gene/[symbol]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params;
  return { title: decodeURIComponent(symbol) };
}

export default function GenePage({ params }: Props) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      {params.then(({ symbol }) => (
        <ComingSoon title={decodeURIComponent(symbol)}>
          We are building this page. It will show the gene, its exons and its known variants.
        </ComingSoon>
      ))}
    </Suspense>
  );
}
