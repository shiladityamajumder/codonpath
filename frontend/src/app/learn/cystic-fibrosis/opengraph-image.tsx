import { guideAt } from "@/features/guides/guides";
import { shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";

const { title, summary } = guideAt("/learn/cystic-fibrosis");

export const alt = title;
export const size = SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareImage({ title, text: summary });
}
