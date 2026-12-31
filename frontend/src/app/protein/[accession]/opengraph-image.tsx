import { failedImage, shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";
import { getProtein } from "@/lib/api/server";
import { plural } from "@/lib/format";

export const alt = "The name of this protein, its gene and its length";
export const size = SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ accession: string }> }) {
  const result = await getProtein(decodeURIComponent((await params).accession));
  if (!result.ok) return failedImage();
  const { name, genes, length } = result.data;
  const symbols = genes.map(({ symbol }) => symbol).slice(0, 3);
  return shareImage({
    title: name,
    detail: plural(length, "amino acid"),
    text: symbols.length > 0 ? `A human protein, made by ${symbols.join(", ")}` : "A human protein",
  });
}
