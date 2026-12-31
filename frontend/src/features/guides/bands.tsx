import { connection } from "next/server";
import type { ReactNode } from "react";

import { Late } from "@/components/late";
import { Reveal } from "@/components/reveal";
import { StructureViewer } from "@/features/structure-viewer/structure-viewer";
import { describeMark } from "@/features/structure-viewer/variant-mark";
import { VariantStory } from "@/features/variant-story/variant-story";
import { getVariant } from "@/lib/api/server";

/** The data for the drawings. Without it, a guide still explains each step in words. */
export async function getEffect(variantId: string) {
  await connection();
  const variant = await getVariant(variantId);
  return variant.ok ? (variant.data.effects[0] ?? null) : null;
}

const Waiting = () => <div className="h-[52rem] bg-night" />;

type StoryProps = {
  variantId: string;
  title: string;
  /** The same story in words, for when the drawing can't be loaded. */
  words: string;
  note?: ReactNode;
};

/** The variant's steps from DNA to protein, on a dark band. */
export function StoryBand(props: StoryProps) {
  return (
    <Late fallback={<Waiting />}>
      <Story {...props} />
    </Late>
  );
}

async function Story({ variantId, title, words, note }: StoryProps) {
  const effect = await getEffect(variantId);
  return (
    <div className="bg-night text-on-night">
      <Reveal className="shell section-space">
        {effect ? (
          <VariantStory effect={effect} title={title} />
        ) : (
          <>
            <h2 className="max-w-3xl title-lg">{title}</h2>
            <p className="mt-6 max-w-2xl lead">{words}</p>
            <p className="mt-4 text-on-night-soft">The drawing isn’t available right now.</p>
          </>
        )}
        {note && <p className="mt-10 max-w-2xl text-on-night-soft">{note}</p>}
      </Reveal>
    </div>
  );
}

type PlaceProps = {
  variantId: string;
  title: string;
  /** Says what the 3D drawing shows, for people who can't see it. */
  label: string;
  children: ReactNode;
};

/** The usual protein in 3D with the place of the change, on a dark band. */
export function PlaceBand(props: PlaceProps) {
  return (
    <Late fallback={<Waiting />}>
      <Place {...props} />
    </Late>
  );
}

async function Place({ variantId, title, label, children }: PlaceProps) {
  const effect = await getEffect(variantId);
  const structure = effect?.protein?.structure;
  return (
    <div className="bg-night text-on-night">
      <Reveal className="shell grid gap-x-10 gap-y-10 section-space lg:grid-cols-12">
        <div className="min-w-0 lg:order-2 lg:col-span-4">
          <h2 className="title-lg">{title}</h2>
          <div className="mt-6 grid gap-5 lead">{children}</div>
          {structure && (
            <p className="mt-6 text-on-night-soft">
              The drawing shows the usual protein, as predicted by AlphaFold, with the place marked.
            </p>
          )}
        </div>
        {effect && structure && (
          <div className="min-w-0 lg:col-span-8">
            <StructureViewer
              modelUrl={structure.modelUrl}
              label={label}
              mark={describeMark(effect).mark}
            />
          </div>
        )}
      </Reveal>
    </div>
  );
}
