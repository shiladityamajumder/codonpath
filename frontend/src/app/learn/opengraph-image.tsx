import { shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";

export const alt = "Learn genetics from real changes";
export const size = SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareImage({
    title: "Learn genetics from real changes",
    text: "Short guides that you can try out yourself.",
  });
}
