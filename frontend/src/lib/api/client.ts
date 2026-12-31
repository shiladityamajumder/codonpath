import { API_URL } from "@/lib/site";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type SearchResult = Schemas["SearchResult"];
export type Suggestion = Schemas["Suggestion"];
export type VariantDetail = Schemas["VariantDetail"];
export type VariantEffect = Schemas["VariantEffect"];
export type Reading = Schemas["Reading"];
export type CodonInfo = Schemas["CodonInfo"];
export type ClinvarAnswer = Schemas["ClinvarAnswer"];
export type Substitution = Schemas["Substitution"];
export type RsidResult = Schemas["RsidResult"];
export type GeneDetail = Schemas["GeneDetail"];
export type TranscriptInfo = Schemas["TranscriptInfo"];
export type GeneVariant = Schemas["GeneVariant"];
export type GeneVariantPage = Schemas["GeneVariantPage"];
export type VariantMap = Schemas["VariantMap"];
export type ProteinDetail = Schemas["ProteinDetail"];
export type FeatureInfo = Schemas["FeatureInfo"];
export type SourceRef = Schemas["SourceRef"];
export type Consequence = Schemas["Consequence"];
export type ClassificationGroup = Schemas["ClassificationGroup"];

export type Query = Record<string, string | number | string[] | null | undefined>;

/** A failed request, with a message that is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function get<T>(
  path: string,
  query: Query = {},
  options?: Pick<RequestInit, "signal" | "headers">,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1${path}${toQueryString(query)}`, options);
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new ApiError("We could not reach the server. Please try again.", "network_error");
  }
  if (response.ok) return response.json();

  const problem: Schemas["Problem"] | null = await response.json().catch(() => null);
  throw new ApiError(
    problem?.detail ?? "Something went wrong. Please try again.",
    problem?.code ?? "unknown_error",
  );
}

function toQueryString(query: Query): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    for (const item of [value].flat()) {
      if (item != null && item !== "") params.append(name, String(item));
    }
  }
  return params.size > 0 ? `?${params}` : "";
}

export const searchFor = (text: string, signal?: AbortSignal) =>
  get<SearchResult>("/search", { q: text }, { signal });

export const listGeneVariants = (symbol: string, query: Query, signal?: AbortSignal) =>
  get<GeneVariantPage>(`/genes/${encodeURIComponent(symbol)}/variants`, query, { signal });
