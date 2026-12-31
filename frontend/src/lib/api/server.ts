/** Loads API data for pages. Every page asks here, so answers are cached in one place. */

import { cacheLife } from "next/cache";

import {
  ApiError,
  get,
  listGeneVariants,
  type GeneDetail,
  type GeneVariantPage,
  type ProteinDetail,
  type RsidResult,
  type VariantDetail,
} from "./client";
import type { ListedKind } from "@/lib/sitemaps";
import type { components } from "./schema";

export type ConditionDetail = components["schemas"]["ConditionDetail"];
export type ConditionPage = components["schemas"]["ConditionPage"];
export type ExploreOverview = components["schemas"]["ExploreOverview"];
export type ChromosomeInfo = components["schemas"]["ChromosomeInfo"];
export type GenePage = components["schemas"]["GenePage"];
export type PageList = components["schemas"]["PageList"];
export type SourcesOverview = components["schemas"]["SourceList"];

/** Errors are returned, not thrown: a thrown error loses its details when it leaves the cache. */
export type Result<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

export async function load<T>(request: Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await request };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, code: error.code, message: error.message };
    throw error;
  }
}

// Times in seconds.
const LATER = { stale: 300, revalidate: 3_600, expire: 86_400 };
const SOON = { stale: 30, revalidate: 1, expire: 60 };

/** Data changes a few times a month. A failure must not be remembered for long. */
export const lifetime = (result: Result<unknown>) => (result.ok ? LATER : SOON);

export async function getVariant(id: string): Promise<Result<VariantDetail>> {
  "use cache";
  const result = await load(get<VariantDetail>(`/variants/${encodeURIComponent(id)}`));
  cacheLife(lifetime(result));
  return result;
}

export async function getRsid(rsid: string): Promise<Result<RsidResult>> {
  "use cache";
  const result = await load(get<RsidResult>(`/rsids/${encodeURIComponent(rsid)}`));
  const isComplete = result.ok && result.data.liveLookup === "done";
  cacheLife(isComplete ? LATER : SOON);
  return result;
}

export async function getGene(symbol: string): Promise<Result<GeneDetail>> {
  "use cache";
  const result = await load(get<GeneDetail>(`/genes/${encodeURIComponent(symbol)}`));
  cacheLife(lifetime(result));
  return result;
}

export async function getFirstVariants(
  symbol: string,
  condition: string | null,
): Promise<Result<GeneVariantPage>> {
  "use cache";
  const result = await load(listGeneVariants(symbol, { condition, limit: 25 }));
  cacheLife(lifetime(result));
  return result;
}

export async function getProtein(accession: string): Promise<Result<ProteinDetail>> {
  "use cache";
  const result = await load(get<ProteinDetail>(`/proteins/${encodeURIComponent(accession)}`));
  cacheLife(lifetime(result));
  return result;
}

export async function getCondition(key: string): Promise<Result<ConditionDetail>> {
  "use cache";
  const result = await load(get<ConditionDetail>(`/conditions/${encodeURIComponent(key)}`));
  cacheLife(lifetime(result));
  return result;
}

export async function getExploreOverview(): Promise<Result<ExploreOverview>> {
  "use cache";
  const result = await load(get<ExploreOverview>("/explore"));
  cacheLife(lifetime(result));
  return result;
}

/** `letter` is "A" to "Z", or "other". */
export async function listConditions(letter: string, page: number): Promise<Result<ConditionPage>> {
  "use cache";
  const result = await load(get<ConditionPage>("/conditions", { letter, page }));
  cacheLife(lifetime(result));
  return result;
}

export async function listGenes(chromosome: string, page: number): Promise<Result<GenePage>> {
  "use cache";
  const result = await load(get<GenePage>("/genes", { chromosome, page }));
  cacheLife(lifetime(result));
  return result;
}

/** The pages for the sitemap. */
export async function getListedPages(kind: ListedKind): Promise<Result<PageList>> {
  "use cache";
  const result = await load(get<PageList>(`/sitemap/${kind}`));
  cacheLife(lifetime(result));
  return result;
}

export async function getSources(): Promise<Result<SourcesOverview>> {
  "use cache";
  const result = await load(get<SourcesOverview>("/sources"));
  cacheLife(lifetime(result));
  return result;
}
