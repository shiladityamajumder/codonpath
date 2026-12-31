"use client";

import { useRef, useState } from "react";

import { DnaStrand } from "@/features/dna-strand/dna-strand";
import { Choice } from "@/features/guides/choice";
import { usePlayer } from "@/lib/motion";

const VERSIONS = [
  { value: "usual", name: "Usual letter" },
  { value: "variant", name: "This variant" },
] as const;

type Props = {
  gene: string;
  /** The letters around the change, as the gene is read. */
  usual: string;
  variant: string;
  changed: number;
};

/** The DNA around a swapped letter. It shows the usual letter first, and then the change. */
export function VariantStrand({ gene, usual, variant, changed }: Props) {
  const [version, setVersion] = useState<"usual" | "variant">("usual");
  const figure = useRef<HTMLElement>(null);
  const player = usePlayer(figure, {
    time: 2_600,
    advance() {
      setVersion("variant");
      return false;
    },
  });

  return (
    <figure ref={figure} className="border-t border-line pt-10 pb-16 lg:pb-24">
      <div className="shell grid items-center gap-x-10 gap-y-8 lg:grid-cols-12">
        <figcaption className="lg:order-2 lg:col-span-4">
          <h2 className="title-md">The change in the DNA</h2>
          <p className="mt-3 mb-6 text-ink-soft">
            {gene} around the change, with its partner strand. When a letter changes, its partner
            changes too.
          </p>
          <Choice
            label="Show"
            options={VERSIONS}
            value={version}
            onChange={(next) => {
              player.stop();
              setVersion(next);
            }}
          />
        </figcaption>
        <DnaStrand
          letters={version === "usual" ? usual : variant}
          changed={changed}
          label={`A double strand of DNA. The marked letter is ${(version === "usual" ? usual : variant)[changed]}.`}
          className="h-52 [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)] sm:h-68 lg:col-span-8"
        />
      </div>
    </figure>
  );
}
