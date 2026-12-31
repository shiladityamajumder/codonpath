const CHAINS = [
  { x: 118, y: 88, isBeta: false },
  { x: 222, y: 88, isBeta: true },
  { x: 118, y: 192, isBeta: true },
  { x: 222, y: 192, isBeta: false },
];

/** Hemoglobin as four chains, each with a place for one oxygen. */
export function HemoglobinDrawing() {
  return (
    <figure className="grid items-center gap-x-12 gap-y-6 sm:grid-cols-[minmax(0,20rem)_1fr]">
      <svg
        viewBox="40 10 260 260"
        className="w-full max-w-72 sm:max-w-none"
        role="img"
        aria-label="Hemoglobin drawn as four round chains. Two of them come from HBB. Each chain holds one oxygen."
      >
        {CHAINS.map(({ x, y, isBeta }) => (
          <g key={`${x}-${y}`}>
            <circle
              cx={x}
              cy={y}
              r="60"
              className={isBeta ? "fill-ink stroke-paper" : "fill-[#c9c9c4] stroke-paper"}
              strokeWidth="5"
            />
            <circle cx={x} cy={y} r="13" className={isBeta ? "fill-teal-light" : "fill-teal"} />
          </g>
        ))}
      </svg>
      <figcaption>
        <ul className="grid gap-4">
          <li className="flex items-center gap-4">
            <span className="size-5 shrink-0 rounded-full bg-ink" />
            Two beta chains, made from HBB
          </li>
          <li className="flex items-center gap-4">
            <span className="size-5 shrink-0 rounded-full bg-[#c9c9c4]" />
            Two alpha chains, made from another gene
          </li>
          <li className="flex items-center gap-4">
            <span className="mx-1 size-3 shrink-0 rounded-full bg-teal" />
            Oxygen, one on each chain
          </li>
        </ul>
        <p className="mt-6 text-sm text-ink-soft">A simple drawing, not to scale.</p>
      </figcaption>
    </figure>
  );
}
