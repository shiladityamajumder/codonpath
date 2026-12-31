"use client";

import { useState } from "react";

import { StructureViewer } from "@/features/structure-viewer/structure-viewer";
import type { FeatureInfo } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

type Props = { name: string; modelUrl: string; features: FeatureInfo[] };

/** Two amino acids that are linked. UniProt gives both ends, and the part between is not included. */
const LINKS = ["Disulfide bond", "Cross-link"];

/** The whole protein in 3D, with a list from which the visitor picks a part to mark. */
export function ProteinShape({ name, modelUrl, features }: Props) {
  const [chosen, setChosen] = useState("");
  const parts = features.flatMap(({ kind, start, end, description }) =>
    start !== null && end !== null && (start === end || !LINKS.includes(kind))
      ? [{ kind, start, end, description }]
      : [],
  );
  const kinds = [...new Set(parts.map(({ kind }) => kind))];
  const part = chosen === "" ? null : parts[Number(chosen)];

  return (
    <div>
      {parts.length > 0 && (
        <label className="mb-5 block max-w-xl">
          <span className="text-on-night-soft">Mark a part</span>
          <select
            value={chosen}
            onChange={(event) => setChosen(event.target.value)}
            className="mt-2 block min-h-12 w-full rounded-lg border border-night-line bg-night-raised px-4 text-on-night"
          >
            <option value="">Nothing marked</option>
            {kinds.map((kind) => (
              <optgroup key={kind} label={kind}>
                {parts.map((item, index) =>
                  item.kind === kind ? (
                    <option key={index} value={index}>
                      {`${item.description ?? kind}, ${place(item)}`}
                    </option>
                  ) : null,
                )}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      <StructureViewer
        modelUrl={modelUrl}
        label={`3D drawing of ${name}.${part ? ` ${part.description ?? part.kind}, ${place(part)}, is marked.` : ""}`}
        mark={part && { from: part.start, to: part.end, expected: null }}
      />
    </div>
  );
}

const place = ({ start, end }: { start: number; end: number }) =>
  start === end ? formatCount(start) : `${formatCount(start)} to ${formatCount(end)}`;
