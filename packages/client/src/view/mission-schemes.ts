/**
 * A mission as one of the schemes (MC45 p. 5: a side scheme in an area no player controls). Where the scenario's strip
 * has no room for pictures (`view/scenario-strip.ts`), the mission lies among the side schemes with its picture, name and
 * threat, and the strip keeps a chip only for who is there with it.
 */

import { t } from "../i18n/translate.js";
import type { BoardModel, SchemePanel } from "./board-model.js";

export function withMissionsAmongSchemes(model: BoardModel): BoardModel {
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
