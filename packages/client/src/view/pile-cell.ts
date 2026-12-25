/**
 * What a pile cell may show of a card (the pile chooser: discard, victory display, and the cards tucked under a host).
 * A card tucked facedown (Crane Daughters under Davos, a Kang stage's Dominion) is a card back: never named, never
 * drawn, the same as `tuckedCardsUnder`; so is one put facedown into a scenario area. Other piles list faceup cards,
 * and a card whose `faceup` flag is stale there keeps its name: only a card actually tucked is concealed.
 */

import type { GameState, InstanceId } from "@mc/engine";
import { cardOf, currentName, getInstance } from "@mc/engine";
import { artLanguageNow } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { localizedNameOf } from "./card-names.js";

export interface PileCellView {
  /** False for a card tucked facedown: no name, no art. */
  readonly revealed: boolean;
  readonly name: string;
}

/**
 * A faceup card's name in the card language, English where there is none. A card turned to another face keeps that
 * face's name: the name table holds the front's.
 */
export function shownNameOf(state: GameState, id: InstanceId): string {
  const cardId = getInstance(state, id)?.cardId;
  const printed = (cardId ? state.cardPool[cardId] : undefined) ?? cardOf(state, id);
  const current = currentName(state, id) ?? printed?.name ?? "";
  if (!cardId || (printed && current !== printed.name)) return current;
  return localizedNameOf(cardId, artLanguageNow()) ?? current;
}

export function pileCellView(state: GameState, id: InstanceId): PileCellView {
  const concealed =
    getInstance(state, id)?.faceup === false &&
    (Object.values(state.instances).some((instance) => instance.tucked?.includes(id)) ||
      Object.values(state.scenarioAreas ?? {}).some((area) => area.includes(id)));
  if (concealed) return { revealed: false, name: t("pile.facedown") };
  return { revealed: true, name: shownNameOf(state, id) };
}
