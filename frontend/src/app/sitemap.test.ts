import { existsSync } from "node:fs";
import { expect, test } from "vitest";

import robots from "./robots";
import sitemap, { generateSitemaps } from "./sitemap";

test("lists every fixed page once, and only pages that exist", async () => {
  const pages = await sitemap({ id: Promise.resolve("pages") });
  const paths = pages.map(({ url }) => new URL(url).pathname);

  expect(new Set(paths).size).toBe(paths.length);
  for (const path of paths) {
    const folder = path
      .replace(/^\/explore\/conditions\/.+/, "/explore/conditions/[letter]")
      .replace(/^\/explore\/chromosomes\/.+/, "/explore/chromosomes/[name]");
    expect(existsSync(`src/app${folder}/page.tsx`), path).toBe(true);
  }
});

test("robots.txt names every sitemap", () => {
  const files = generateSitemaps().map(({ id }) => `http://localhost:3000/sitemap/${id}.xml`);

  expect(robots().sitemap).toEqual(files);
});
