import type { Metadata } from "next";
import { Suspense } from "react";

import { ComingSoon } from "@/components/coming-soon";

type Props = PageProps<"/variant/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: decodeURIComponent(id) };
}

export default function VariantPage({ params }: Props) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      {params.then(({ id }) => (
        <ComingSoon title={decodeURIComponent(id)}>
          We are building this page. It will follow this variant from DNA to protein.
        </ComingSoon>
      ))}
    </Suspense>
  );
}
