import type { FeatureInfo } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

/** Every kind of feature gets its own row along the protein. */
export function FeatureTracks({ features, length }: { features: FeatureInfo[]; length: number }) {
  const placed = features.filter(({ start, end }) => start !== null && end !== null);
  const kinds = [...new Set(placed.map(({ kind }) => kind))];
  if (kinds.length === 0) return <p>UniProt lists no features with a known position.</p>;

  return (
    <div>
      <ul>
        {kinds.map((kind) => {
          const items = placed.filter((item) => item.kind === kind);
          return (
            <li
              key={kind}
              className="grid items-center gap-x-6 gap-y-2 border-b border-night-line py-3 sm:grid-cols-[13rem_1fr]"
            >
              <span className="flex justify-between gap-3">
                {kind}
                <span className="text-on-night-soft">{items.length}</span>
              </span>
              <span className="relative block h-5" aria-hidden>
                <span className="absolute inset-x-0 top-1/2 h-px bg-night-line" />
                {items.map(({ start, end, description }, index) => (
                  <span
                    key={index}
                    title={`${description ?? kind}, ${range(start!, end!)}`}
                    className="absolute h-full rounded-xs bg-on-night ring-1 ring-night hover:bg-teal-light"
                    style={{
                      left: `${((start! - 1) / length) * 100}%`,
                      width: `max(3px, ${((end! - start! + 1) / length) * 100}%)`,
                    }}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex justify-between text-sm text-teal-light sm:ml-[14.5rem]">
        <span>1</span>
        <span>Amino acid {formatCount(length)}</span>
      </p>

      <details className="mt-8">
        <summary className="min-h-11 py-2">
          <span className="text-link">Read them as a list</span>
        </summary>
        <ul className="mt-3 max-h-96 overflow-y-auto border-t border-night-line">
          {placed.map(({ kind, start, end, description }, index) => (
            <li
              key={index}
              className="grid gap-x-6 border-b border-night-line py-3 sm:grid-cols-[13rem_8rem_1fr]"
            >
              <span>{kind}</span>
              <span className="text-teal-light">{range(start!, end!)}</span>
              <span className="text-on-night-soft">{description}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

const range = (start: number, end: number) =>
  start === end ? formatCount(start) : `${formatCount(start)} to ${formatCount(end)}`;
