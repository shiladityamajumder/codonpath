import { Bond, StructureElement, StructureProperties } from "molstar/lib/mol-model/structure";
import type { Location } from "molstar/lib/mol-model/location";
import type { ColorTheme } from "molstar/lib/mol-theme/color";
import { ColorThemeCategory } from "molstar/lib/mol-theme/color/categories";
import type { ThemeDataContext } from "molstar/lib/mol-theme/theme";
import { getUncertainty } from "molstar/lib/mol-theme/color/uncertainty";
import { Color } from "molstar/lib/mol-util/color";
import { ParamDefinition as PD } from "molstar/lib/mol-util/param-definition";

import { CERTAINTY } from "./certainty";

export type Palette = { mark: Color; certainty: Color[] };

const PARAMS = { from: PD.Numeric(0), to: PD.Numeric(-1) };

/** Colours the protein by AlphaFold's confidence, and the marked amino acids in the brand colour. */
export function markedTheme(palette: Palette): ColorTheme.Provider<typeof PARAMS, "marked"> {
  const factory: ColorTheme.Factory<typeof PARAMS, "group"> = (_, props) => ({
    factory,
    granularity: "group",
    color: (location: Location) => {
      const atom = atomAt(location);
      if (!atom) return palette.certainty[0];
      const position = StructureProperties.residue.label_seq_id(atom);
      if (position >= props.from && position <= props.to) return palette.mark;
      // AlphaFold stores its confidence in the file where experiments store the uncertainty.
      const confidence = getUncertainty(atom.unit, atom.element);
      return palette.certainty[CERTAINTY.findIndex(({ from }) => confidence >= from)];
    },
    props,
  });

  return {
    name: "marked",
    label: "Marked part",
    category: ColorThemeCategory.Residue,
    factory,
    getParams: () => PARAMS,
    defaultValues: PD.getDefaultValues(PARAMS),
    isApplicable: (context: ThemeDataContext) => !!context.structure,
  };
}

const bondAtom = StructureElement.Location.create();

function atomAt(location: Location): StructureElement.Location | null {
  if (StructureElement.Location.is(location)) return location;
  if (!Bond.isLocation(location)) return null;
  const { aStructure, aUnit, aIndex } = location;
  return StructureElement.Location.set(bondAtom, aStructure, aUnit, aUnit.elements[aIndex]);
}
