import { ExonDrawing } from "@/features/share/drawings";
import { failedImage, shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";
import { getGene } from "@/lib/api/server";
import { plural } from "@/lib/format";

export const alt = "The parts of this gene, drawn to scale";
export const size = SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ symbol: string }> }) {
  const result = await getGene(decodeURIComponent((await params).symbol));
  if (!result.ok) return failedImage();
  const { symbol, name, transcripts } = result.data;
  const main = transcripts.find(({ exons }) => exons.length > 0);
  if (!main) return shareImage({ title: symbol, text: upperFirst(name) });
  const parts = [
    plural(main.exons.length, "exon"),
    main.proteinLength && plural(main.proteinLength, "amino acid"),
  ];
  return shareImage({
    title: symbol,
    detail: parts.filter(Boolean).join(", "),
    text: upperFirst(name),
    children: <ExonDrawing transcript={main} />,
  });
}

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
