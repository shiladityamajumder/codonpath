/** A protein as AlphaFold predicts it, coloured by confidence, with a part that can be marked. */
import {
  type Structure,
  StructureElement,
  StructureProperties,
} from "molstar/lib/mol-model/structure";
import { PluginStateObject } from "molstar/lib/mol-plugin-state/objects";
import { StateTransforms } from "molstar/lib/mol-plugin-state/transforms";
import { MolScriptBuilder as MS } from "molstar/lib/mol-script/language/builder";
import type { StateObjectSelector } from "molstar/lib/mol-state";
import { getUncertainty } from "molstar/lib/mol-theme/color/uncertainty";

import { markedTheme } from "./marked-theme";
import { createCamera, createStage, type View } from "./stage";

export type Range = { from: number; to: number };
export type AminoAcidInfo = { position: number; short: string; confidence: number };

/** A single amino acid is drawn with all its atoms. A long part is only coloured. */
const MOST_WITH_ATOMS = 12;

type Options = {
  modelUrl: string;
  /** False when the visitor asked for less motion. */
  animate: boolean;
  onPoint: (aminoAcid: AminoAcidInfo | null) => void;
};

export type Scene = Awaited<ReturnType<typeof createScene>>;

export async function createScene(element: HTMLElement, { modelUrl, animate, onPoint }: Options) {
  const stage = await createStage(element);
  const { color } = stage;
  const palette = {
    mark: color("crimson-light"),
    certainty: [1, 2, 3, 4].map((level) => color(`certain-${level}`)),
  };

  const { plugin } = stage;

  try {
    const theme = markedTheme(palette);
    plugin.representation.structure.themes.colorThemeRegistry.add(theme);
    const { cell, structure } = await stage.load(modelUrl);

    const ribbon = await plugin.builders.structure.representation.addRepresentation(cell, {
      type: "cartoon",
      color: theme.name as never,
      colorParams: { from: 0, to: -1 } as never,
    });
    const aminoAcids = readAminoAcids(structure);
    const camera = createCamera(stage, structure, animate);
    let marked: StateObjectSelector<PluginStateObject.Molecule.Structure> | undefined;
    let queue = Promise.resolve();

    async function drawMark(range: Range | null) {
      const update = plugin.build();
      if (marked) update.delete(marked);
      update.to(ribbon).update(StateTransforms.Representation.StructureRepresentation3D, (old) => {
        old.colorTheme = { name: theme.name, params: range ?? { from: 0, to: -1 } };
      });
      await update.commit();
      marked = undefined;
      if (!range) return;

      marked = await plugin.builders.structure.tryCreateComponentFromExpression(
        cell,
        MS.struct.generator.atomGroups({
          "residue-test": MS.core.rel.inRange([
            MS.struct.atomProperty.macromolecular.label_seq_id(),
            range.from,
            range.to,
          ]),
        }),
        `part-${range.from}-${range.to}`,
      );
      if (marked && range.to - range.from < MOST_WITH_ATOMS) {
        await plugin.builders.structure.representation.addRepresentation(marked, {
          type: "ball-and-stick",
          typeParams: { sizeFactor: 0.32 },
          color: "uniform",
          colorParams: { value: palette.mark },
        });
      }
    }

    plugin.behaviors.interaction.hover.subscribe(({ current }) => {
      if (!StructureElement.Loci.is(current.loci)) return onPoint(null);
      const atom = StructureElement.Loci.getFirstLocation(current.loci);
      const position = atom && StructureProperties.residue.label_seq_id(atom);
      onPoint((position && aminoAcids.get(position)) || null);
    });

    return {
      aminoAcids,

      /** Colours a part of the protein, and draws its atoms if it is short. */
      mark(range: Range | null) {
        // One at a time: a visitor can choose the next part before this one is drawn.
        queue = queue.then(() => drawMark(range));
        return queue;
      },

      show: (view: View) => camera.show(view, marked?.data),
      turn: camera.turn,
      zoom: camera.zoom,
      spin: camera.spin,
      dispose: stage.dispose,
    };
  } catch (error) {
    stage.dispose();
    throw error;
  }
}

function readAminoAcids(structure: Structure): Map<number, AminoAcidInfo> {
  const found = new Map<number, AminoAcidInfo>();
  const atom = StructureElement.Location.create(structure);
  for (const unit of structure.units) {
    atom.unit = unit;
    for (let i = 0; i < unit.elements.length; i++) {
      atom.element = unit.elements[i];
      const position = StructureProperties.residue.label_seq_id(atom);
      if (found.has(position)) continue;
      const code = StructureProperties.atom.label_comp_id(atom);
      const short = code.charAt(0) + code.slice(1).toLowerCase();
      const confidence = getUncertainty(unit, atom.element);
      found.set(position, { position, short, confidence });
    }
  }
  return found;
}
