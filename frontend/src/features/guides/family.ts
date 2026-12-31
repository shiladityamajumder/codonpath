/** How many of someone's two HBB copies have the sickle letter. */
export type Copies = 0 | 1 | 2;

/** The four equally likely children. Each one gets one copy from each parent. */
export function childrenOf(first: Copies, second: Copies): [boolean, boolean][] {
  const copies = (count: Copies) => [count > 0, count > 1];
  return copies(first).flatMap((one) =>
    copies(second).map((two): [boolean, boolean] => [one, two]),
  );
}

const CHANCE = ["None", "1 in 4", "1 in 2", "3 in 4", "Every child"];

/** The chance that a child has this many sickle copies. */
export function chanceOf(children: [boolean, boolean][], copies: Copies): string {
  return CHANCE[children.filter(([one, two]) => Number(one) + Number(two) === copies).length];
}
