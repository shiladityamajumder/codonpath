import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { chromosomeHref, CHROMOSOMES, letterHref, LETTERS } from "@/features/explore/lists";
import { GUIDES } from "@/features/guides/guides";
import { getListedPages } from "@/lib/api/server";
import { SITE_URL } from "@/lib/site";
import { SITEMAPS, type ListedKind } from "@/lib/sitemaps";

const FOLDERS: Record<ListedKind, string> = {
  genes: "/gene/",
  conditions: "/condition/",
  variants: "/variant/",
};

const PAGES = [
  "/",
  "/explore",
  "/learn",
  "/dna",
  ...GUIDES.map(({ href }) => href),
  "/data",
  "/about",
  ...LETTERS.map(letterHref),
  ...CHROMOSOMES.map(chromosomeHref),
];

export function generateSitemaps() {
  return SITEMAPS.map((id) => ({ id }));
}

/** We don't know which pages changed with new data, so we don't give a date. */
export default async function sitemap({
  id,
}: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const kind = (await id) as (typeof SITEMAPS)[number];
  if (kind === "pages") return PAGES.map((path) => ({ url: SITE_URL + path }));

  await connection();
  const result = await getListedPages(kind);
  // An error tells search engines to come back later. An empty list would say that we have none.
  if (!result.ok) throw new Error(result.message);
  return result.data.keys.map((key) => ({
    url: `${SITE_URL}${FOLDERS[kind]}${encodeURIComponent(key)}`,
  }));
}
