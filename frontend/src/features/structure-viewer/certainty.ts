/** AlphaFold's own four levels of confidence, from 0 to 100, highest first. */
export const CERTAINTY = [
  { from: 90, name: "Very sure", range: "90 to 100", swatch: "bg-certain-1" },
  { from: 70, name: "Sure", range: "70 to 90", swatch: "bg-certain-2" },
  { from: 50, name: "Not very sure", range: "50 to 70", swatch: "bg-certain-3" },
  { from: 0, name: "Unsure", range: "below 50", swatch: "bg-certain-4" },
] as const;

export const certaintyOf = (confidence: number) =>
  CERTAINTY.find(({ from }) => confidence >= from) ?? CERTAINTY[3];
