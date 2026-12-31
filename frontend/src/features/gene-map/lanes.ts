import type { ClassificationGroup, VariantMap } from "@/lib/api/client";

/** One row of the variant map: how many variants of one kind sit in each stretch of the protein. */
export type Lane = {
  group: ClassificationGroup;
  /** All variants in this group, including those without a place in the protein. */
  total: number;
  /** One number per stretch, from the first amino acid to the last. */
  counts: number[];
  highest: number;
};

export type VariantLanes = {
  total: number;
  proteinLength: number | null;
  /** The amino acids at which each stretch begins and ends. */
  stretches: { from: number; to: number }[];
  lanes: Lane[];
};

const GROUPS: ClassificationGroup[] = ["pathogenic", "uncertain", "conflicting", "benign", "other"];
const MOST_STRETCHES = 120;

export function drawLanes(map: VariantMap): VariantLanes {
  const { proteinLength, total } = map;
  const stretches = proteinLength ? split(proteinLength) : [];

  const lanes = GROUPS.map((group) => ({
    group,
    total: map.byClassification[group] ?? 0,
    counts: stretches.map(() => 0),
    highest: 0,
  })).filter((lane) => lane.total > 0);

  for (const [position, , classification, , count] of map.points) {
    const lane = lanes.find(({ group }) => group === map.classifications[classification]);
    const index = stretches.findIndex(({ to }) => position <= to);
    if (!lane || index < 0) continue;
    lane.counts[index] += count;
    lane.highest = Math.max(lane.highest, lane.counts[index]);
  }
  return { total, proteinLength, stretches, lanes };
}

/** Every stretch has the same size, or some bars would be higher only because they are wider. */
function split(length: number) {
  const size = Math.ceil(length / MOST_STRETCHES);
  return Array.from({ length: Math.ceil(length / size) }, (_, i) => ({
    from: i * size + 1,
    to: Math.min((i + 1) * size, length),
  }));
}
