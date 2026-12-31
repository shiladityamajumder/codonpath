import type { VariantEffect } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

/** The whole protein, drawn to scale: the usual one above, the one from this variant below. */
export function ProteinBars({ effect }: { effect: VariantEffect }) {
  const { reading, proteinPosition, protein } = effect;
  if (!reading) return null;
  const { lengthBefore, lengthAfter } = reading;
  const longest = Math.max(lengthBefore, lengthAfter ?? 0);
  const percent = (value: number) => `${(value / longest) * 100}%`;
  const at = proteinPosition ? percent(proteinPosition - 0.5) : null;
  const parts = (protein?.canShowPosition ? protein.features : [])
    .filter(({ kind, start, end }) => WIDE_PARTS.has(kind) && start && end)
    .slice(0, 3);

  return (
    <div className="flex h-72 flex-col justify-center gap-10 sm:h-80" aria-hidden>
      <div className="relative animate-rise">
        <p className="mb-3 flex justify-between gap-4">
          <span>Usual protein</span>
          <span className="text-on-night-soft">{formatCount(lengthBefore)} amino acids</span>
        </p>
        <div
          className="relative h-5 rounded-xs bg-[#8b8b87]"
          style={{ width: percent(lengthBefore) }}
        />
        {parts.map(({ kind, start, end, description }) => (
          <div
            key={`${kind}-${start}`}
            className="relative mt-2 h-7"
            style={{ marginLeft: percent(start! - 1), width: percent(end! - start! + 1) }}
          >
            <div className="h-1.5 border-x border-b border-teal-light" />
            <p className="absolute mt-1 text-sm whitespace-nowrap text-teal-light">
              {description ?? kind}
            </p>
          </div>
        ))}
      </div>

      <div className="relative animate-rise [animation-delay:0.15s]">
        <p className="mb-3 flex justify-between gap-4">
          <span>With this variant</span>
          <span className="text-on-night-soft">
            {lengthAfter === null ? "Length not known" : `${formatCount(lengthAfter)} amino acids`}
          </span>
        </p>
        <div className="relative h-5">
          <div
            className={`h-full rounded-xs ${lengthAfter === null ? "bg-linear-to-r from-[#8b8b87] from-70% to-transparent" : "bg-[#8b8b87]"}`}
            style={{ width: percent(lengthAfter ?? longest), minWidth: "3px" }}
          />
          {at && (
            <>
              <span
                className="absolute -inset-y-2 w-1 -translate-x-1/2 bg-crimson ring-2 ring-night"
                style={{ left: at }}
              />
              <span
                className="absolute top-full mt-3 -translate-x-1/2 font-mono text-sm text-crimson-light"
                style={{ left: `clamp(1.5rem, ${at}, calc(100% - 1.5rem))` }}
              >
                {formatCount(proteinPosition!)}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Parts that are long enough to be seen when the whole protein is drawn. */
const WIDE_PARTS = new Set(["Domain", "Region", "Repeat", "Transmembrane", "Zinc finger", "Motif"]);
