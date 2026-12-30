import type { Metadata } from "next";
import { Suspense } from "react";

import { ComingSoon } from "@/components/coming-soon";

type Props = PageProps<"/protein/[accession]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { accession } = await params;
  return { title: decodeURIComponent(accession) };
}

export default function ProteinPage({ params }: Props) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      {params.then(({ accession }) => (
        <ComingSoon title={decodeURIComponent(accession)}>
          We are building this page. It will show what the protein does and its 3D shape.
        </ComingSoon>
      ))}
    </Suspense>
  );
}
