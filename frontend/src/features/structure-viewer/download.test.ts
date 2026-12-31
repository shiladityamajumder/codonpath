// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterEach, expect, it, vi } from "vitest";

import { downloadStructure } from "./download";

afterEach(() => vi.unstubAllGlobals());

it("unpacks the files that we host", async () => {
  const file = await readFile("public/structures/1bna.bcif.gz");
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array(file)));

  const content = await downloadStructure("/structures/1bna.bcif.gz");

  expect(content).toHaveLength(167_352);
  expect(new TextDecoder().decode(content.slice(0, 40))).toContain("version");
});

it("fails when the file is missing", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  await expect(downloadStructure("/none.bcif")).rejects.toThrow("404");
});
