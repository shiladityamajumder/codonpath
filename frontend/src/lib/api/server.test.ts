import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function headersOf(key: string) {
  vi.stubEnv("WEBSITE_KEY", key);
  const fetchPage = vi.fn(async () => Response.json({}));
  vi.stubGlobal("fetch", fetchPage);
  const { load } = await import("./server");
  const { searchFor } = await import("./client");
  await load("/explore");
  await searchFor("HBB");
  return fetchPage.mock.calls.map((call: unknown[]) => (call[1] as RequestInit).headers);
}

it("sends the key with page data, and never with what a browser asks for", async () => {
  expect(await headersOf("secret")).toEqual([{ "X-Website-Key": "secret" }, undefined]);
});

it("works without a key", async () => {
  expect(await headersOf("")).toEqual([undefined, undefined]);
});
