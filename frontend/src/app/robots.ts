import type { MetadataRoute } from "next";

import { SITEMAPS } from "@/lib/sitemaps";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: SITEMAPS.map((name) => `${SITE_URL}/sitemap/${name}.xml`),
  };
}
