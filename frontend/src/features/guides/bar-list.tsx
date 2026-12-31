import { formatCount } from "@/lib/format";

/** Counts as bars, each with its name, number and share. */
export function BarList({ rows }: { rows: { name: string; value: number }[] }) {
  const total = rows.reduce((sum, { value }) => sum + value, 0);
  return (
    <dl className="grid gap-5">
      {rows.map(({ name, value }) => {
        const share = total > 0 ? (value / total) * 100 : 0;
        return (
          <div key={name}>
            <dt className="flex justify-between gap-6">
              <span>{name}</span>
              <span className="whitespace-nowrap text-ink-soft tabular-nums">
                {formatCount(value)}
                {total > 0 && ` (${share > 0 && share < 1 ? "under 1" : Math.round(share)}%)`}
              </span>
            </dt>
            <dd className="mt-2 h-3 rounded-xs bg-line" aria-hidden>
              <div
                className="h-full origin-left rounded-xs bg-ink transition-[width] duration-500 ease-out seen:animate-widen"
                style={{ width: `${share}%` }}
              />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
