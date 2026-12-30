import { API_URL } from "@/lib/site";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type SearchResult = Schemas["SearchResult"];
export type Interpretation = Schemas["Interpretation"];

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

async function get<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = `${API_URL}/api/v1${path}?${new URLSearchParams(params)}`;
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new ApiError("We could not reach the server. Please try again.", "network_error");
  }
  if (response.ok) return response.json();

  const problem: Schemas["Problem"] | null = await response.json().catch(() => null);
  throw new ApiError(
    problem?.detail ?? "Something went wrong. Please try again.",
    problem?.code ?? "unknown_error",
  );
}

export const searchFor = (text: string) => get<SearchResult>("/search", { q: text });
