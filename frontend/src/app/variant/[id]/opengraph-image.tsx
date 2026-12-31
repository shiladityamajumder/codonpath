import { CodonDrawing, LetterChange } from "@/features/share/drawings";
import { failedImage, shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";
import { columnsFor } from "@/features/variant-story/steps";
import { explain, shortName } from "@/features/variant-story/wording";
import { getVariant } from "@/lib/api/server";

export const alt = "The DNA letters of this variant, next to those of the usual gene";
export const size = SIZE;
export const contentType = "image/png";

/**
 * It never shows ClinVar's answer. Chats keep an image for months, and the answer can change.
 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  if (/^rs\d+$/i.test(id)) {
    return shareImage({ title: id.toLowerCase(), text: "All DNA changes known by this number." });
  }
  const result = await getVariant(id);
  if (!result.ok) return failedImage();
  const { effects, rsid, ref, alt: changed } = result.data;
  const [effect] = effects;
  if (!effect) {
    return shareImage({
      title: "A change in the DNA",
      detail: rsid ?? id,
      children: <LetterChange before={ref} after={changed} />,
    });
  }

  const detail = [shortName(effect, id), rsid].filter(Boolean).join(", ");
  if (effect.proteinChangeCheck === "differs") {
    return shareImage({ title: `A change in ${effect.geneSymbol}`, detail });
  }
  const columns = columnsFor(effect);
  const { readingRef, readingAlt } = effect;
  return shareImage({
    title: explain(effect).title,
    detail,
    children:
      columns.length > 0 ? (
        <CodonDrawing
          columns={columns}
          isSwap={readingRef.length === 1 && readingAlt.length === 1}
        />
      ) : (
        <LetterChange before={readingRef} after={readingAlt} />
      ),
  });
}
