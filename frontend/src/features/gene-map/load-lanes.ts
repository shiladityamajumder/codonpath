import { cacheLife } from "next/cache";

import { type VariantMap } from "@/lib/api/client";
import { lifetime, load, type Result } from "@/lib/api/server";
import { drawLanes, type VariantLanes } from "./lanes";

/** The full map has up to 33,000 points. We only keep the drawing, which is always small. */
export async function getVariantLanes(symbol: string): Promise<Result<VariantLanes>> {
  "use cache";
  const result = await load<VariantMap>(`/genes/${encodeURIComponent(symbol)}/variant-map`);
  cacheLife(lifetime(result));
  return result.ok ? { ok: true, data: drawLanes(result.data) } : result;
}
