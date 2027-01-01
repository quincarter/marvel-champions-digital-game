/**
 * A pick among cards in play that the table cannot light up where they lie, because one of them is not drawn on it (an
 * enemy engaged with another player) or they have no room: the cards come out over the table, each from its own place or
 * from the seat that has it, as the cards found in a pile do (`found-cards.ts`). What the table says of a card where it
 * lies is written under it: whom it is engaged with, its hit points and statuses, and what the pick comes to. Pure.
 */

import { cardOf, getPlayer, locateCard, playerCardOwnerOf, type GameState, type InstanceId } from "@mc/engine";
import { CARD_BACKS } from "../art/art-source.js";
import { isLandscapeType } from "./board-model.js";
import { statusLine } from "./choice-tile-notes.js";
import type { FoundCard, FoundQuestion } from "./found-cards.js";
import type { TableQuestion } from "./table-question.js";

/** The card on the table that stands for the place of one that is not drawn: its player's, or the one it is attached to. */
function nearOf(state: GameState, id: InstanceId): InstanceId | null {
  const zone = locateCard(state, id);
  if (zone?.kind === "playArea") return getPlayer(state, zone.playerId)?.identity.instanceId ?? null;
  return zone?.kind === "attachment" ? zone.hostInstanceId : null;
}

/** `question` as its cards ask it, drawn out of play; `asked` is the same pick with nothing picked yet. */
export function drawnOutQuestionOf(state: GameState, asked: TableQuestion, selected: readonly string[]): FoundQuestion {
  const cards = asked.panel.options.map((option): FoundCard => {
    const { instanceId, name, art, lines, statuses, warning } = option;
    // A villain is in no zone of its own.
    const pile = locateCard(state, instanceId) ?? ({ kind: "villainArea" } as const);
    const card = cardOf(state, instanceId);
    return {
      instanceId,
      name,
      art,
      back: playerCardOwnerOf(state, instanceId) === null ? CARD_BACKS.encounter : CARD_BACKS.player,
      pile,
      facedown: false,
      sideways: card !== undefined && isLandscapeType(card.type),
      inPlay: {
        near: nearOf(state, instanceId),
        caption: [...lines, ...(statuses ? [statusLine(statuses)] : []), ...(warning ? [warning] : [])],
      },
    };
  });
  const picked = new Set([...asked.optionIds].flatMap(([id, option]) => (selected.includes(option) ? [id] : [])));
  return { optionIds: asked.optionIds, picked, cards };
}
