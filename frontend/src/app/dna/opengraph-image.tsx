import { shareImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";

export const alt = "Inside DNA";
export const size = SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareImage({
    title: "Inside DNA",
    text: "Turn it, copy it, and watch a cell read it.",
  });
}
