/**
 * What all 3D drawings share: starting Mol*, the library that draws molecules, and its camera.
 * Mol* is large, so pages load the files that use it only when the visitor gets near a drawing.
 */
import { Structure } from "molstar/lib/mol-model/structure";
import { Quat, Vec3 } from "molstar/lib/mol-math/linear-algebra";
import { DefaultTrackballBindings } from "molstar/lib/mol-canvas3d/controls/trackball";
import { PluginBehaviors } from "molstar/lib/mol-plugin/behavior";
import { PluginContext } from "molstar/lib/mol-plugin/context";
import { PluginSpec } from "molstar/lib/mol-plugin/spec";
import { Binding } from "molstar/lib/mol-util/binding";
import { Color } from "molstar/lib/mol-util/color";
import { ButtonsType, ModifiersKeys } from "molstar/lib/mol-util/input/input-observer";

import { downloadStructure } from "./download";

export type View = "whole" | "close";

/** How much of the neighbourhood a close-up shows around the marked part, in ångström. */
const SURROUNDINGS = 10;

export class NoGraphicsError extends Error {
  override name = "NoGraphicsError";
}

export type Stage = Awaited<ReturnType<typeof createStage>>;

/** An empty drawing in the page's colours. */
export async function createStage(element: HTMLElement) {
  const styles = getComputedStyle(element);
  const color = (name: string) => Color.fromHexStyle(styles.getPropertyValue(`--color-${name}`));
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
  let stopListening = () => {};
  const dispose = () => {
    stopListening();
    plugin.dispose();
  };

  try {
    await plugin.init();
    if (!(await plugin.mountAsync(element)) || !plugin.canvas3d) throw new NoGraphicsError();
    stopListening = keepPageScrolling(element);
    plugin.canvas3d.setAttribs({ trackball: { bindings: BINDINGS } });
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    plugin,
    color,
    dispose,

    /** Downloads a structure file. */
    async load(url: string) {
      const data = await downloadStructure(url);
      const file = await plugin.builders.data.rawData({ data });
      const trajectory = await plugin.builders.structure.parseTrajectory(file, "mmcif");
      const model = await plugin.builders.structure.createModel(trajectory);
      const cell = await plugin.builders.structure.createStructure(model);
      if (!cell.data) throw new Error("The file holds no structure.");
      return { cell, structure: cell.data };
    },
  };
}

/** Moves the camera around a structure. Without `animate`, it jumps. */
export function createCamera(
  { plugin }: Pick<Stage, "plugin">,
  structure: Structure,
  animate: boolean,
) {
  const duration = animate ? 700 : 0;
  return {
    show(view: View, marked?: Structure) {
      const { camera } = plugin.canvas3d!;
      const { eye, side, up } = bestSide(structure, marked);
      let { center, radius } = structure.boundary.sphere;
      let distance: number;
      if (view === "close" && marked) {
        ({ center, radius } = marked.boundary.sphere);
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

    /** Turns the drawing, in degrees to the right and down. */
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
  };
}

/** Looks from the side where the marked part is, with the longest side level. */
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
 * drawing, two fingers or Ctrl with the wheel zoom.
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
