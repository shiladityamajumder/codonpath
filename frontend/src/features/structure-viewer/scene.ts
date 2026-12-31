/**
 * The only file that talks to Mol*, the library that draws the protein. It is large, so the page
 * loads this file only when the visitor gets near the drawing.
 */
import { Structure, StructureElement, StructureProperties } from "molstar/lib/mol-model/structure";
import { Quat, Vec3 } from "molstar/lib/mol-math/linear-algebra";
import { DefaultTrackballBindings } from "molstar/lib/mol-canvas3d/controls/trackball";
import { PluginStateObject } from "molstar/lib/mol-plugin-state/objects";
import { StateTransforms } from "molstar/lib/mol-plugin-state/transforms";
import { PluginBehaviors } from "molstar/lib/mol-plugin/behavior";
import { PluginContext } from "molstar/lib/mol-plugin/context";
import { PluginSpec } from "molstar/lib/mol-plugin/spec";
import { MolScriptBuilder as MS } from "molstar/lib/mol-script/language/builder";
import type { StateObjectSelector } from "molstar/lib/mol-state";
import { getUncertainty } from "molstar/lib/mol-theme/color/uncertainty";
import { Binding } from "molstar/lib/mol-util/binding";
import { Color } from "molstar/lib/mol-util/color";
import { ButtonsType, ModifiersKeys } from "molstar/lib/mol-util/input/input-observer";

import { markedTheme } from "./marked-theme";

export type Range = { from: number; to: number };
export type AminoAcidInfo = { position: number; short: string; confidence: number };
export type View = "whole" | "close";

/** A single amino acid is drawn with all its atoms. A long part is only coloured. */
const MOST_WITH_ATOMS = 12;
/** How much of the neighbourhood a close-up shows around the marked part, in ångström. */
const SURROUNDINGS = 10;

export class NoGraphicsError extends Error {}

type Options = {
  modelUrl: string;
  /** False when the visitor asked for less motion. */
  animate: boolean;
  onPoint: (aminoAcid: AminoAcidInfo | null) => void;
};

export type Scene = Awaited<ReturnType<typeof createScene>>;

export async function createScene(element: HTMLElement, { modelUrl, animate, onPoint }: Options) {
  const styles = getComputedStyle(element);
  const color = (name: string) => Color.fromHexStyle(styles.getPropertyValue(`--color-${name}`));
  const palette = {
    mark: color("crimson-light"),
    certainty: [1, 2, 3, 4].map((level) => color(`certain-${level}`)),
  };

  const plugin = new PluginContext({
    actions: [],
    behaviors: [
      PluginSpec.Behavior(PluginBehaviors.Representation.HighlightLoci),
      PluginSpec.Behavior(PluginBehaviors.CustomProps.SecondaryStructure),
    ],
    canvas3d: {
      renderer: {
        backgroundColor: color("night"),
        highlightColor: color("on-night"),
        highlightStrength: 0.6,
      },
      camera: { helper: { axes: { name: "off", params: {} } } },
    },
  });

  try {
    await plugin.init();
    if (!(await plugin.mountAsync(element)) || !plugin.canvas3d) throw new NoGraphicsError();
    const theme = markedTheme(palette);
    plugin.representation.structure.themes.colorThemeRegistry.add(theme);
    const stopListening = keepPageScrolling(element);
    plugin.canvas3d.setAttribs({ trackball: { bindings: BINDINGS } });

    const file = await plugin.builders.data.download({ url: modelUrl, isBinary: true });
    const trajectory = await plugin.builders.structure.parseTrajectory(file, "mmcif");
    const model = await plugin.builders.structure.createModel(trajectory);
    const cell = await plugin.builders.structure.createStructure(model);
    const structure = cell.data;
    if (!structure) throw new Error("The model holds no structure.");

    const ribbon = await plugin.builders.structure.representation.addRepresentation(cell, {
      type: "cartoon",
      color: theme.name as never,
      colorParams: { from: 0, to: -1 } as never,
    });
    const aminoAcids = readAminoAcids(structure);
    const duration = animate ? 700 : 0;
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

      show(view: View) {
        const { camera } = plugin.canvas3d!;
        const { eye, side, up } = bestSide(structure, marked?.data);
        let { center, radius } = structure.boundary.sphere;
        let distance: number;
        if (view === "close" && marked?.data) {
          ({ center, radius } = marked.data.boundary.sphere);
          radius += SURROUNDINGS;
          distance = camera.getTargetDistance(radius);
        } else {
          const { width, height } = camera.viewport;
          const slope = Math.tan(camera.state.fov / 2);
          distance = distanceToFit(structure, { eye, side, up }, (slope * width) / height, slope);
        }
        const position = Vec3.scaleAndAdd(Vec3(), center, eye, distance);
        camera.setState({ target: Vec3.clone(center), position, up, radius }, duration);
      },

      /** Turns the protein, in degrees to the right and down. */
      turn(right: number, down: number) {
        const camera = plugin.canvas3d!.camera;
        const { position, target, up } = camera.state;
        const eye = Vec3.sub(Vec3(), position, target);
        const side = Vec3.normalize(Vec3(), Vec3.cross(Vec3(), up, eye));
        const rotation = Quat.multiply(
          Quat(),
          Quat.setAxisAngle(Quat(), Vec3.normalize(Vec3(), up), (-right * Math.PI) / 180),
          Quat.setAxisAngle(Quat(), side, (-down * Math.PI) / 180),
        );
        Vec3.transformQuat(eye, eye, rotation);
        camera.setState(
          {
            position: Vec3.add(Vec3(), target, eye),
            up: Vec3.transformQuat(Vec3(), up, rotation),
          },
          0,
        );
      },

      zoom(factor: number) {
        const camera = plugin.canvas3d!.camera;
        const { position, target } = camera.state;
        const eye = Vec3.scale(Vec3(), Vec3.sub(Vec3(), position, target), 1 / factor);
        camera.setState({ position: Vec3.add(Vec3(), target, eye) }, animate ? 200 : 0);
      },

      spin(on: boolean) {
        plugin.canvas3d!.setProps({
          trackball: {
            animate: on
              ? { name: "spin", params: { speed: 0.06, axis: Vec3.create(0, -1, 0) } }
              : { name: "off", params: {} },
          },
        });
      },

      dispose() {
        stopListening();
        plugin.dispose();
      },
    };
  } catch (error) {
    plugin.dispose();
    throw error;
  }
}

/** Looks from the side where the marked part is, with the longest side of the protein level. */
function bestSide(structure: Structure, marked: Structure | undefined) {
  const { dirA, dirB, dirC } = Structure.getPrincipalAxes(structure).boxAxes;
  const eye = Vec3.normalize(Vec3(), dirC);
  if (marked) {
    const outwards = Vec3.sub(
      Vec3(),
      marked.boundary.sphere.center,
      structure.boundary.sphere.center,
    );
    if (Vec3.magnitude(outwards) > 1) Vec3.normalize(eye, outwards);
  }
  const longest = Math.abs(Vec3.dot(eye, Vec3.normalize(Vec3(), dirA))) < 0.95 ? dirA : dirB;
  const up = Vec3.normalize(Vec3(), Vec3.cross(Vec3(), eye, longest));
  return { eye, up, side: Vec3.cross(Vec3(), up, eye) };
}

/** How far away the camera must be for every atom to be in the picture, with a little space. */
function distanceToFit(
  structure: Structure,
  { eye, side, up }: ReturnType<typeof bestSide>,
  widthSlope: number,
  heightSlope: number,
): number {
  const { center } = structure.boundary.sphere;
  const place = Vec3();
  let distance = 0;
  for (const unit of structure.units) {
    for (let i = 0; i < unit.elements.length; i++) {
      unit.conformation.position(unit.elements[i], place);
      Vec3.sub(place, place, center);
      const across = Math.abs(Vec3.dot(place, side)) / widthSlope;
      const upwards = Math.abs(Vec3.dot(place, up)) / heightSlope;
      distance = Math.max(distance, Vec3.dot(place, eye) + Math.max(across, upwards));
    }
  }
  return distance * 1.12;
}

/** Mol*'s letter keys would act while someone types elsewhere. We bring our own keys and buttons. */
const BINDINGS = {
  ...Object.fromEntries(
    Object.entries(DefaultTrackballBindings).map(([name, binding]) => [
      name,
      name.startsWith("drag") ? binding : Binding.Empty,
    ]),
  ),
  scrollZoom: Binding([
    Binding.Trigger(ButtonsType.Flag.Auxilary, ModifiersKeys.create({ control: true })),
  ]),
} as typeof DefaultTrackballBindings;

/**
 * Lets the page scroll when the pointer or a finger is on the drawing. A sideways swipe turns the
 * protein, two fingers or Ctrl with the wheel zoom.
 */
function keepPageScrolling(element: HTMLElement): () => void {
  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey) event.stopPropagation();
  };
  // Mol* cancels every touch, which would stop the page. `touch-action` in our styles decides.
  const onTouch = (event: TouchEvent) => {
    if (event.touches.length === 1) event.preventDefault = () => {};
  };
  const options = { capture: true, passive: true };
  element.addEventListener("wheel", onWheel, options);
  element.addEventListener("touchstart", onTouch, options);
  element.addEventListener("touchmove", onTouch, options);
  return () => {
    element.removeEventListener("wheel", onWheel, options);
    element.removeEventListener("touchstart", onTouch, options);
    element.removeEventListener("touchmove", onTouch, options);
  };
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
