/**
 * A mission as one of the schemes (MC45 p. 5: a side scheme in an area no player controls). Where the scenario's strip
 * has no room for pictures (`view/scenario-strip.ts`), the mission lies among the side schemes with its picture, name and
 * threat, and the strip keeps a chip only for who is there with it.
 */

import { t } from "../i18n/translate.js";
import type { BoardModel, SchemePanel } from "./board-model.js";
import { stripItems, type StripItems } from "./loose-strip-items.js";
import type { StripPlace } from "./scenario-strip.js";

export interface SchemesWithStrip<Place extends StripPlace = StripPlace> {
  /** The table with any mission that moved among its side schemes. */
  readonly model: BoardModel;
  /** Null for a scenario with nothing to put in a strip, and once its only card was a mission that moved. */
  readonly laid: { readonly strip: StripItems; readonly place: Place } | null;
}

/** Where the schemes and the strip lie: a mission moves among the schemes only where `place` has to fold the strip. */
export function schemesWithStrip<Place extends StripPlace>(
  model: BoardModel,
  extra: Parameters<typeof stripItems>[1],
  place: (model: BoardModel, strip: StripItems) => Place,
): SchemesWithStrip<Place> {
  const lay = (table: BoardModel): SchemesWithStrip<Place> => {
    const strip = stripItems(table, extra);
    return { model: table, laid: strip.items.length > 0 ? { strip, place: place(table, strip) } : null };
  };
  const asIs = lay(model);
  if (!asIs.laid?.place.folded) return asIs;
  const among = withMissionsAmongSchemes(model);
  return among === model ? asIs : lay(among);
}

export function withMissionsAmongSchemes<Model extends Pick<BoardModel, "sideSchemes" | "scenarioPlayAreas">>(
  model: Model,
): Model {
  const missions: SchemePanel[] = [];
  const scenarioPlayAreas = model.scenarioPlayAreas.flatMap((area) => {
    if (area.neutral) return [area];
    const cards = area.cards.filter((card) => card.scheme === null);
    if (cards.length === area.cards.length) return [area];
    for (const { scheme } of area.cards)
      if (scheme) missions.push({ ...scheme, areaLabel: t("board.strip.short.mission") });
    return cards.length > 0 ? [{ ...area, cards, count: cards.length }] : [];
  });
  if (missions.length === 0) return model;
  return { ...model, sideSchemes: [...model.sideSchemes, ...missions], scenarioPlayAreas };
}
