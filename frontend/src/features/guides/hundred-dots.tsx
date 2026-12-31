export type DotGroup = { count: number; name: string; look: "dark" | "striped" };

const LOOKS: Record<DotGroup["look"] | "rest", string> = {
  dark: "bg-ink",
  striped:
    "border border-ink bg-[repeating-linear-gradient(135deg,var(--color-ink)_0_2px,transparent_2px_5px)]",
  rest: "bg-[#d3d3ce]",
};

/** One hundred dots, one for each of a hundred cases. */
export function HundredDots({ groups, rest }: { groups: DotGroup[]; rest: string }) {
  const looks = groups.flatMap(({ count, look }) => Array<DotGroup["look"]>(count).fill(look));
  return (
    <div>
      <div className="grid max-w-2xl grid-cols-10 gap-1.5 sm:grid-cols-20" aria-hidden>
        {Array.from({ length: 100 }, (_, index) => (
          <span
            key={index}
            className={`aspect-square rounded-full transition-colors duration-500 ${LOOKS[looks[index] ?? "rest"]}`}
          />
        ))}
      </div>
      <ul className="mt-6 grid gap-2">
        {[...groups, { count: 100 - looks.length, name: rest, look: "rest" as const }].map(
          ({ name, look }) => (
            <li key={name} className="flex items-center gap-3">
              <span className={`size-4 shrink-0 rounded-full ${LOOKS[look]}`} />
              {name}
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
