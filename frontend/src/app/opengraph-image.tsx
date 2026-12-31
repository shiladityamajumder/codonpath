import { homeImage } from "@/features/share/share-image";
import { SIZE } from "@/features/share/theme";

export const alt = "The gene HBB, in which one changed letter causes sickle cell disease";
export const size = SIZE;
export const contentType = "image/png";

export default function Image() {
  return homeImage();
}
