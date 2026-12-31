import { failedImage, shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";
import { getCondition } from "@/lib/api/server";
import { formatCount } from "@/lib/format";

const MOST_GENES = 3;

export const alt = "The name of this condition, and genes with variants reported for it";
export const size = SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ key: string }> }) {
  const result = await getCondition(decodeURIComponent((await params).key));
  if (!result.ok) return failedImage();
  const { condition, genes, geneCount } = result.data;
  const symbols = genes.map(({ symbol }) => symbol).slice(0, MOST_GENES);
  const others = geneCount - symbols.length;
  return shareImage({
    title: condition.name,
    detail:
      symbols.length > 0
        ? `Variants reported in ${symbols.join(", ")}${others > 0 ? ` and ${formatCount(others)} more` : ""}`
        : undefined,
  });
}
