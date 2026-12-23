/**
 * What a pile cell may show of a card (the pile chooser: discard, victory display, and the cards tucked under a host).
 * A card tucked facedown (Crane Daughters under Davos, a Kang stage's Dominion) is a card back: never named, never
 * drawn, the same as `tuckedCardsUnder`; so is one put facedown into a scenario area. Other piles list faceup cards, and
 * a card whose `faceup` flag is stale there keeps its name: only a card actually tucked is concealed.
 */

import type { GameState, InstanceId } from "@mc/engine";
import { cardOf, currentName, getInstance } from "@mc/engine";
import { t } from "../i18n/translate.js";

export interface PileCellView {
  /** False for a card tucked facedown: no name, no art. */
  readonly revealed: boolean;
  readonly name: string;
}

export function pileCellView(state: GameState, id: InstanceId): PileCellView {
  const concealed =
    getInstance(state, id)?.faceup === false &&
    (Object.values(state.instances).some((instance) => instance.tucked?.includes(id)) ||
      Object.values(state.scenarioAreas ?? {}).some((area) => area.includes(id)));
  if (concealed) return { revealed: false, name: t("pile.facedown") };
  return { revealed: true, name: currentName(state, id) ?? cardOf(state, id)?.name ?? "" };
}
