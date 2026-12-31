import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadFailed } from "@/components/page-message";
import { PageLoading } from "@/components/page-loading";
import { RsidChoices } from "@/features/variant-page/rsid-choices";
import { VariantView } from "@/features/variant-page/variant-view";
import { explain, shortName } from "@/features/variant-story/wording";
import { getRsid, getVariant } from "@/lib/api/server";

type Props = PageProps<"/variant/[id]">;

const isRsid = (id: string) => /^rs\d+$/i.test(id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = decodeURIComponent((await params).id);
  if (isRsid(id)) {
    return {
      title: id.toLowerCase(),
      description: `All DNA changes known as ${id.toLowerCase()}.`,
    };
  }
  const result = await getVariant(id);
  if (!result.ok) return { title: "Variant" };
  const [effect] = result.data.effects;
  const { rsid } = result.data;
  return {
    title: `${shortName(effect, id)}${rsid ? ` (${rsid})` : ""}`,
    description: effect ? `${explain(effect).title}. ${explain(effect).detail}` : undefined,
  };
}

export default function VariantPage({ params }: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Variant params={params} />
    </Suspense>
  );
}

async function Variant({ params }: Pick<Props, "params">) {
  const id = decodeURIComponent((await params).id);
  if (!isRsid(id)) {
    const result = await getVariant(id);
    return result.ok ? <VariantView variant={result.data} /> : <LoadFailed {...result} />;
  }

  const result = await getRsid(id.toLowerCase());
  if (!result.ok) return <LoadFailed {...result} />;
  const [only, ...others] = result.data.alleles;
  if (only && others.length === 0 && only.origin !== "ensembl") redirect(`/variant/${only.id}`);
  return <RsidChoices result={result.data} />;
}
