"use client";

import Link from "next/link";
import { useState } from "react";

import { ExternalLink } from "@/components/external-link";
import { NightButton } from "@/components/night-button";
import { DrawingControls, DrawingFrame } from "@/features/structure-viewer/drawing-frame";
import { useScene } from "@/features/structure-viewer/use-scene";
import type { Pointed } from "./molecule-scene";
import { modelUrlOf, MOLECULES, type Molecule, type MoleculePart } from "./molecules";

const SWATCHES: Record<MoleculePart["colour"], string> = {
  "on-night": "bg-on-night",
  "on-night-soft": "bg-on-night-soft",
  "certain-2": "bg-certain-2",
  "certain-3": "bg-certain-3",
  "crimson-light": "bg-crimson-light",
};

/** Measured shapes around DNA, one at a time. */
export function MoleculePicker() {
  const [chosen, setChosen] = useState(MOLECULES[0]);
  const { id, title, text, link, measuredBy } = chosen;
  return (
    <div>
      <div role="group" aria-label="Choose a shape" className="mb-10 flex flex-wrap gap-2">
        {MOLECULES.map((molecule) => (
          <NightButton
            key={molecule.id}
            isOn={molecule === chosen}
            onClick={() => setChosen(molecule)}
          >
            {molecule.button}
          </NightButton>
        ))}
      </div>
      <div className="grid gap-x-10 gap-y-10 lg:grid-cols-12">
        <div aria-live="polite" className="min-w-0 lg:order-2 lg:col-span-4">
          <div key={id} className="animate-rise">
            <h3 className="title-md">{title}</h3>
            <p className="mt-4 lead">{text}</p>
            {link && (
              <p className="mt-5">
                <Link href={link.href} prefetch={false} className="font-medium text-link">
                  {link.name}
                </Link>
              </p>
            )}
            <p className="mt-6 text-on-night-soft">
              Measured by {measuredBy}.{" "}
              <ExternalLink href={`https://www.rcsb.org/structure/${id}`}>PDB {id}</ExternalLink>
            </p>
          </div>
        </div>
        <div className="min-w-0 lg:col-span-8">
          <MoleculeViewer key={id} molecule={chosen} />
        </div>
      </div>
    </div>
  );
}

function MoleculeViewer({ molecule }: { molecule: Molecule }) {
  const { parts, withAtoms = false, label } = molecule;
  const modelUrl = modelUrlOf(molecule);
  const [pointed, setPointed] = useState<Pointed | null>(null);
  const [isSpinning, setIsSpinning] = useState(true);
  const { frame, status, setStatus, scene } = useScene(
    modelUrl,
    async (element, animate) => {
      const { createMoleculeScene } = await import("./molecule-scene");
      const options = { modelUrl, parts, withAtoms, animate, onPoint: setPointed };
      const made = await createMoleculeScene(element, options);
      made.show("whole");
      made.spin(animate);
      setIsSpinning(animate);
      return made;
    },
    { isFinished: true },
  );

  function spin() {
    scene?.spin(!isSpinning);
    setIsSpinning(!isSpinning);
  }

  const isReady = status === "ready";
  return (
    <div>
      <DrawingFrame
        frame={frame}
        scene={scene}
        status={status}
        label={label}
        onLoad={() => setStatus("loading")}
      />
      <DrawingControls scene={scene} isReady={isReady} isSpinning={isSpinning} onSpin={spin} />
      <p className="mt-4 min-h-7">
        {pointed ? (
          <>
            <span className="font-mono text-teal-light">{pointed.name}</span> in: {pointed.part}
          </>
        ) : (
          <span className="text-on-night-soft">
            Drag to turn it. Point at a part to see its name.
          </span>
        )}
      </p>
      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-night-line pt-5 text-sm">
        {parts.map(({ name, colour }) => (
          <li key={name} className="flex items-center gap-2">
            <span className={`h-2.5 w-6 rounded-full ${SWATCHES[colour]}`} />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
