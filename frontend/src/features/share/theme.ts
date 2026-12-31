/** The colours of `styles/tokens.css`. An image can't read CSS variables. */
export const COLOURS = {
  paper: "#f8f8f6",
  line: "#e1e1dd",
  ink: "#0a0a0a",
  soft: "#595957",
  grey: "#8b8b87",
  crimson: "#dc143c",
  teal: "#0f766e",
};

export const SIZE = { width: 1200, height: 630 };
export const PADDING = 64;
export const INNER_WIDTH = SIZE.width - 2 * PADDING;

/** Long names need smaller letters to fit on three lines. */
export function titleSize(title: string): number {
  if (title.length <= 26) return 92;
  if (title.length <= 48) return 76;
  return title.length <= 90 ? 58 : 46;
}
