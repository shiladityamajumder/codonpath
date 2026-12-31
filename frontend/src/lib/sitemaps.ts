/** One file for each kind of page. "pages" holds those that don't come from the database. */
export const SITEMAPS = ["pages", "genes", "conditions", "variants"] as const;

export type ListedKind = Exclude<(typeof SITEMAPS)[number], "pages">;
