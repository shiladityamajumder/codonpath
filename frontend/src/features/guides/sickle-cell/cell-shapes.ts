/** The geometry of the blood cell drawing, in a box of 400 by 300. */

type Point = [x: number, y: number];
type Curve = [Point, Point, Point, Point];

// The left half of each edge. The right half is its mirror image.
const SICKLE_TOP: Curve = [
  [62, 236],
  [64, 128],
  [126, 56],
  [200, 56],
];
const SICKLE_BOTTOM: Curve = [
  [62, 236],
  [92, 176],
  [142, 138],
  [200, 138],
];

const mirror = (x: number) => 400 - x;

/** Both outlines have the same four curves, so a browser can turn one into the other. */
function outline(top: Curve, bottom: Curve): string {
  const [left, a, b, up] = top;
  const [, c, d, down] = bottom;
  const at = (x: number, y: number) => `${x} ${y}`;
  return [
    `M${at(...left)}`,
    `C${at(...a)} ${at(...b)} ${at(...up)}`,
    `C${at(mirror(b[0]), b[1])} ${at(mirror(a[0]), a[1])} ${at(mirror(left[0]), left[1])}`,
    `C${at(mirror(c[0]), c[1])} ${at(mirror(d[0]), d[1])} ${at(...down)}`,
    `C${at(...d)} ${at(...c)} ${at(...left)}Z`,
  ].join("");
}

const RADIUS = 122;
const BEND = RADIUS * 0.5523; // Makes four curves look like a circle.
const LEFT: Point = [200 - RADIUS, 150];

export const ROUND = outline(
  [LEFT, [LEFT[0], 150 - BEND], [200 - BEND, 150 - RADIUS], [200, 150 - RADIUS]],
  [LEFT, [LEFT[0], 150 + BEND], [200 - BEND, 150 + RADIUS], [200, 150 + RADIUS]],
);
export const SICKLE = outline(SICKLE_TOP, SICKLE_BOTTOM);

/** How many hemoglobins each stiff rod has, and how far it lies between the top and bottom edge. */
const RODS = [
  { count: 17, depth: 0.22 },
  { count: 17, depth: 0.5 },
  { count: 15, depth: 0.78 },
];
const GAP = 13;

/** Places in rods that follow the bend of the sickle. */
export const IN_RODS: Point[] = RODS.flatMap(({ count, depth }) => {
  const curve = SICKLE_TOP.map(([x, y], index) => [
    x + (SICKLE_BOTTOM[index][0] - x) * depth,
    y + (SICKLE_BOTTOM[index][1] - y) * depth,
  ]) as Curve;
  // From the middle outwards, with the same distance between neighbours.
  const half = walk(curve, GAP, (count + 1) / 2);
  return [...half.slice(1).reverse(), ...half.map(([x, y]): Point => [mirror(x), y])].map(rounded);
});

/** The same number of places, spread evenly over the round cell like seeds in a sunflower. */
export const SPREAD: Point[] = IN_RODS.map((_, index) => {
  const distance = (RADIUS - 14) * Math.sqrt((index + 0.5) / IN_RODS.length);
  const angle = index * 2.39996;
  return rounded([200 + distance * Math.cos(angle), 150 + distance * Math.sin(angle)]);
});

/** Points along the curve, starting at its end (the middle of the cell). */
function walk([a, b, c, d]: Curve, gap: number, count: number): Point[] {
  const points: Point[] = [d];
  for (let step = 999; step >= 0 && points.length < count; step--) {
    const t = step / 1000;
    const mix = (axis: 0 | 1) =>
      (1 - t) ** 3 * a[axis] +
      3 * (1 - t) ** 2 * t * b[axis] +
      3 * (1 - t) * t ** 2 * c[axis] +
      t ** 3 * d[axis];
    const point: Point = [mix(0), mix(1)];
    const last = points[points.length - 1];
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= gap) points.push(point);
  }
  return points;
}

/** The server and the browser may differ in the last digits. Rounding makes them agree. */
function rounded([x, y]: Point): Point {
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}
