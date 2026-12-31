/** A measured structure from the Protein Data Bank, with each part in its own colour. */
import { StructureElement, StructureProperties } from "molstar/lib/mol-model/structure";
import { MolScriptBuilder as MS } from "molstar/lib/mol-script/language/builder";

import { createCamera, createStage } from "@/features/structure-viewer/stage";
import type { MoleculePart } from "./molecules";

export type Pointed = { part: string; name: string };

type Options = {
  modelUrl: string;
  parts: MoleculePart[];
  /** Small molecules are drawn with every atom. */
  withAtoms: boolean;
  animate: boolean;
  onPoint: (pointed: Pointed | null) => void;
};

export type MoleculeScene = Awaited<ReturnType<typeof createMoleculeScene>>;

export async function createMoleculeScene(
  element: HTMLElement,
  { modelUrl, parts, withAtoms, animate, onPoint }: Options,
) {
  const stage = await createStage(element);
  const { plugin, color } = stage;
  try {
    const { cell, structure } = await stage.load(modelUrl);
    for (const [index, { chains, colour }] of parts.entries()) {
      const component = await plugin.builders.structure.tryCreateComponentFromExpression(
        cell,
        MS.struct.generator.atomGroups({
          "entity-test": MS.core.rel.eq([MS.ammp("entityType"), "polymer"]),
          "chain-test": MS.core.set.has([MS.set(...chains), MS.ammp("auth_asym_id")]),
        }),
        `part-${index}`,
      );
      if (!component) throw new Error(`The file has no chain ${chains.join(", ")}.`);
      const look = { color: "uniform", colorParams: { value: color(colour) } } as const;
      const { representation } = plugin.builders.structure;
      await representation.addRepresentation(component, { type: "cartoon", ...look });
      if (withAtoms) {
        await representation.addRepresentation(component, {
          type: "ball-and-stick",
          typeParams: { sizeFactor: 0.2 },
          ...look,
        });
      }
    }

    plugin.behaviors.interaction.hover.subscribe(({ current }) => {
      const atom = StructureElement.Loci.is(current.loci)
        ? StructureElement.Loci.getFirstLocation(current.loci)
        : undefined;
      if (!atom) return onPoint(null);
      const chain = StructureProperties.chain.auth_asym_id(atom);
      const part = parts.find(({ chains }) => chains.includes(chain));
      const name = nameOf(StructureProperties.atom.label_comp_id(atom));
      onPoint(part ? { part: part.name, name } : null);
    });

    return { ...createCamera(stage, structure, animate), dispose: stage.dispose };
  } catch (error) {
    stage.dispose();
    throw error;
  }
}

/** "DA" is the letter A in DNA, "A" the same in RNA, and "GLU" an amino acid. */
function nameOf(code: string): string {
  if (code.length < 3) return code.slice(-1);
  return code.charAt(0) + code.slice(1).toLowerCase();
}
