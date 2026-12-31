import Link from "next/link";

import { ExternalLink } from "@/components/external-link";
import { Reveal } from "@/components/reveal";
import { StructureViewer } from "@/features/structure-viewer/structure-viewer";
import { describeMark } from "@/features/structure-viewer/variant-mark";
import type { FeatureInfo, VariantEffect } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

type Props = { effect: VariantEffect; protein: NonNullable<VariantEffect["protein"]> };

/** Where the change is in the protein: in words first, and in 3D when AlphaFold has a shape. */
export function ProteinPlace({ effect, protein }: Props) {
  const { accession, name, length, structure, features, canShowPosition } = protein;
  const { mark, text } = describeMark(effect);

  const words = (
    <div className="min-w-0">
      <p className="lead">
        {canShowPosition
          ? structure || !mark
            ? text
            : "AlphaFold has no shape for this protein, so there is no 3D drawing."
          : "UniProt lists another version of this protein, so its positions may not match this change. That is why we don’t mark a place or draw the shape."}
      </p>
      {features.length > 0 && <FeaturesHere features={features} />}
      {structure && (
        <div className="mt-8 border-t border-night-line pt-5 text-on-night-soft">
          <p>
            This is the usual protein, as predicted by AlphaFold. It isn’t an experiment, and it
            doesn’t show how the change alters the shape.
          </p>
          {structure.meanConfidence < 70 && (
            <p className="mt-3 text-on-night">
              AlphaFold isn’t sure of much of this shape, so don’t draw conclusions from it.
            </p>
          )}
          <p className="mt-3 text-on-night">
            <ExternalLink href={`https://alphafold.ebi.ac.uk/entry/${accession}`}>
              Open it at AlphaFold
            </ExternalLink>
          </p>
        </div>
      )}
    </div>
  );

  return (
    <section className="bg-night text-on-night">
      <Reveal className="shell section-space">
        <h2 className="max-w-3xl title-lg">Its place in the protein</h2>
        <p className="mt-4 mb-10 text-on-night-soft">
          <Link href={`/protein/${accession}`} className="text-on-night text-link">
            {name}
          </Link>
          , {formatCount(length)} amino acids
        </p>
        {structure ? (
          <div className="grid gap-x-10 gap-y-10 lg:grid-cols-12">
            <div className="min-w-0 lg:order-2 lg:col-span-4">{words}</div>
            <div className="min-w-0 lg:col-span-8">
              <StructureViewer
                modelUrl={structure.modelUrl}
                label={`3D drawing of ${name}. ${text}`}
                mark={mark}
              />
            </div>
          </div>
        ) : (
          <div className="max-w-3xl">{words}</div>
        )}
      </Reveal>
    </section>
  );
}

function FeaturesHere({ features }: { features: FeatureInfo[] }) {
  return (
    <div className="mt-8">
      <h3 className="text-on-night-soft">What UniProt says about this spot</h3>
      <ul className="mt-2 max-h-72 overflow-y-auto">
        {features.map(({ kind, start, end, description }, index) => (
          <li key={index} className="border-t border-night-line py-3">
            {description ?? kind}
            <span className="block text-sm text-teal-light">
              {description && `${kind}, `}
              {start === end || end === null
                ? formatCount(start ?? 0)
                : `${formatCount(start ?? 0)} to ${formatCount(end)}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
