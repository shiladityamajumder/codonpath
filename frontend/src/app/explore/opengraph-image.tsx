import { shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";

export const alt = "Explore human genes and diseases";
export const size = SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareImage({
    title: "Explore human genes and diseases",
    text: "By topic, from A to Z, or by chromosome.",
  });
}
