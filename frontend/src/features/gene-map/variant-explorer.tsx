"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { Reveal } from "@/components/reveal";
import { Stars } from "@/features/evidence/stars";
import { CLASSIFICATIONS, CONSEQUENCES } from "@/features/variant-story/wording";
import {
  ApiError,
  listGeneVariants,
  type ClassificationGroup,
  type Consequence,
  type GeneVariant,
} from "@/lib/api/client";
import { formatCount, plural } from "@/lib/format";
import type { VariantLanes } from "./lanes";
import { VariantLanesChart, type Range } from "./variant-lanes-chart";

type Page = { variants: GeneVariant[]; nextCursor: string | null };

type Filters = {
  classification: ClassificationGroup | "";
  consequence: Consequence | "";
  minStars: number;
  range: Range | null;
  condition: { key: string; name: string } | null;
};

type Props = {
  symbol: string;
  lanes: VariantLanes;
  firstPage: Page;
  condition: Filters["condition"];
};

const PAGE_SIZE = 25;

/** The map and the list below it. Both use the same filters. */
export function VariantExplorer({ symbol, lanes, firstPage, condition }: Props) {
  const [filters, setFilters] = useState<Filters>({
    classification: "",
    consequence: "",
    minStars: 0,
    range: null,
    condition,
  });
  const [page, setPage] = useState(firstPage);
  const [status, setStatus] = useState<"ready" | "loading" | { problem: string }>("ready");
  const request = useRef<AbortController>(null);

  async function load(wanted: Filters, cursor: string | null) {
    request.current?.abort();
    const { signal } = (request.current = new AbortController());
    setStatus("loading");
    try {
      const { range, condition, ...rest } = wanted;
      const next = await listGeneVariants(
        symbol,
        {
          ...rest,
          condition: condition?.key,
          from: range?.from,
          to: range?.to,
          cursor,
          limit: PAGE_SIZE,
        },
        signal,
      );
      setPage((shown) => ({
        variants: cursor ? [...shown.variants, ...next.variants] : next.variants,
        nextCursor: next.nextCursor,
      }));
      setStatus("ready");
    } catch (error) {
      if (signal.aborted) return;
      setStatus({ problem: error instanceof ApiError ? error.message : "Something went wrong." });
    }
  }

  function change(part: Partial<Filters>) {
    const wanted = { ...filters, ...part };
    setFilters(wanted);
    void load(wanted, null);
  }

  const { classification, consequence, minStars, range } = filters;

  return (
    <>
      <div className="bg-night text-on-night">
        <Reveal className="shell section-space">
          <h2 className="max-w-3xl title-lg">
            {formatCount(lanes.total)} known {lanes.total === 1 ? "variant" : "variants"} in{" "}
            {symbol}
          </h2>
          {lanes.stretches.length > 0 && (
            <VariantLanesChart
              lanes={lanes}
              range={range}
              chosen={classification || null}
              onRange={(range) => change({ range })}
              onLane={(group) => change({ classification: group === classification ? "" : group })}
            />
          )}
        </Reveal>
      </div>

      <div className="shell section-space" id="variants">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-4 border-b border-ink pb-6">
          <Choice
            label="ClinVar’s answer"
            value={classification}
            onChange={(value) => change({ classification: value as Filters["classification"] })}
            options={lanes.lanes.map(({ group }) => [group, CLASSIFICATIONS[group]])}
          />
          <Choice
            label="Effect"
            value={consequence}
            onChange={(value) => change({ consequence: value as Filters["consequence"] })}
            options={Object.entries(CONSEQUENCES)}
          />
          <Choice
            label="Review stars"
            value={minStars ? String(minStars) : ""}
            onChange={(value) => change({ minStars: Number(value) })}
            options={[1, 2, 3, 4].map((n) => [String(n), n === 4 ? "4" : `${n} or more`])}
          />
          {range && (
            <Chip onRemove={() => change({ range: null })}>
              Positions {formatCount(range.from)} to {formatCount(range.to)}
            </Chip>
          )}
          {filters.condition && (
            <Chip onRemove={() => change({ condition: null })}>{filters.condition.name}</Chip>
          )}
        </div>

        <div aria-live="polite" aria-busy={status === "loading"}>
          {typeof status === "object" ? (
            <p className="py-8">{status.problem}</p>
          ) : page.variants.length === 0 && status === "ready" ? (
            <p className="py-8">No variants match these filters.</p>
          ) : (
            <ul className={status === "loading" ? "opacity-50 transition-opacity" : ""}>
              {page.variants.map((variant) => (
                <Row key={variant.id} variant={variant} />
              ))}
            </ul>
          )}
        </div>

        {page.nextCursor && (
          <button
            type="button"
            disabled={status === "loading"}
            onClick={() => void load(filters, page.nextCursor)}
            className="mt-8 min-h-12 rounded-lg border border-ink px-6 font-medium transition-colors hover:bg-ink hover:text-white disabled:opacity-50"
          >
            {status === "loading" ? "Loading…" : `Show ${PAGE_SIZE} more`}
          </button>
        )}
        {!page.nextCursor && page.variants.length > 0 && status === "ready" && (
          <p className="mt-8 text-ink-soft">
            That’s all: {plural(page.variants.length, "variant")}.
          </p>
        )}
      </div>
    </>
  );
}

function Row({ variant }: { variant: GeneVariant }) {
  const { id, hgvsP, hgvsC, rsid, consequence, germline, proteinChangeCheck } = variant;
  return (
    <li className="border-b border-line">
      <Link
        href={`/variant/${id}`}
        prefetch={false}
        className="group grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[1.1fr_1fr_1.2fr] sm:items-baseline"
      >
        <span className="min-w-0">
          <span className="block font-medium wrap-anywhere transition-colors group-hover:text-crimson">
            {hgvsP ?? hgvsC ?? id}
            {proteinChangeCheck === "differs" && (
              <span className="font-normal text-ink-soft"> (not confirmed)</span>
            )}
          </span>
          <span className="block font-mono text-sm wrap-anywhere text-ink-soft">
            {[hgvsP && hgvsC, rsid].filter(Boolean).join("  ")}
          </span>
        </span>
        <span>{CONSEQUENCES[consequence]}</span>
        <span className="flex flex-wrap items-center justify-between gap-x-4">
          {germline ? (
            <>
              <span className="first-letter:uppercase">{germline.classification}</span>
              <Stars count={germline.stars} />
            </>
          ) : (
            <span className="text-ink-soft">No answer for inherited changes</span>
          )}
        </span>
      </Link>
    </li>
  );
}

type ChoiceProps = {
  label: string;
  value: string;
  options: [value: string, label: string][];
  onChange: (value: string) => void;
};

function Choice({ label, value, options, onChange }: ChoiceProps) {
  return (
    <label className="min-w-40 flex-1 sm:max-w-60">
      <span className="mb-1.5 block text-sm text-ink-soft">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-lg border border-[#8b8b87] bg-surface px-3"
      >
        <option value="">All</option>
        {options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Chip({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-ink px-4 text-left text-white"
    >
      <span>{children}</span>
      <span aria-hidden>×</span>
      <span className="sr-only">(remove this filter)</span>
    </button>
  );
}
