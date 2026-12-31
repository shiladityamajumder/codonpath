import { cacheLife } from "next/cache";

import { get, type ClassificationGroup, type Consequence, type VariantMap } from "@/lib/api/client";
import { lifetime, load, type Result } from "@/lib/api/server";

export type KindOfChange = Extract<
  Consequence,
  "missense_variant" | "synonymous_variant" | "frameshift_variant"
>;
export type AnswerCounts = Record<KindOfChange, Partial<Record<ClassificationGroup, number>>>;

/** How many variants of each kind have which answer in ClinVar. */
export function countAnswers(
  map: Pick<VariantMap, "points" | "consequences" | "classifications">,
): AnswerCounts {
  const counts: AnswerCounts = {
    missense_variant: {},
    synonymous_variant: {},
    frameshift_variant: {},
  };
  for (const [, consequence, classification, , amount] of map.points) {
    const kind = counts[map.consequences[consequence] as KindOfChange];
    const group = map.classifications[classification] as ClassificationGroup | undefined;
    if (kind && group) kind[group] = (kind[group] ?? 0) + amount;
  }
  return counts;
}

export type GeneAnswers = { counts: AnswerCounts; version: string };

/** The full map is large. We only keep the counts. */
export async function getAnswers(symbol: string): Promise<Result<GeneAnswers>> {
  "use cache";
  const result = await load(get<VariantMap>(`/genes/${encodeURIComponent(symbol)}/variant-map`));
  cacheLife(lifetime(result));
  if (!result.ok) return result;
  const version = result.data.sources.find(({ source }) => source === "clinvar")?.version ?? "";
  return { ok: true, data: { counts: countAnswers(result.data), version } };
}
