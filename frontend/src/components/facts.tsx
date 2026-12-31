import type { ReactNode } from "react";

export type Fact = [label: string, value: ReactNode];

/** Label and value, one per line. Facts without a value are left out. */
export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="border-t border-line">
      {facts
        .filter(([, value]) => value != null && value !== "")
        .map(([label, value]) => (
          <div
            key={label}
            className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[11rem_1fr]"
          >
            <dt className="text-ink-soft">{label}</dt>
            <dd className="min-w-0 wrap-anywhere">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
