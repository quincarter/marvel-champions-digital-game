/**
 * A pick among cards in play that the table cannot light up where they lie, because one of them is not drawn on it (an
 * enemy engaged with another player) or they have no room: the cards come out over the table, each from its own place or
 * from the seat that has it, as the cards found in a pile do (`found-cards.ts`). What the table says of a card where it
 * lies is written under it: whom it is engaged with, its hit points and statuses, and what the pick comes to. Pure.
 */

import { cardOf, playerCardOwnerOf, type GameState } from "@mc/engine";
import { CARD_BACKS } from "../art/art-source.js";
import { isLandscapeType } from "./board-model.js";
import { statusLine } from "./choice-tile-notes.js";
import { nearOf, pileOf, type FoundCard, type FoundQuestion } from "./found-cards.js";
import type { TableQuestion } from "./table-question.js";

/** `question` as its cards ask it, drawn out of play; `asked` is the same pick with nothing picked yet. */
export function drawnOutQuestionOf(state: GameState, asked: TableQuestion, selected: readonly string[]): FoundQuestion {
  const cards = asked.panel.options.map((option): FoundCard => {
    const { instanceId, name, art, lines, outcome, statuses, warning } = option;
    const card = cardOf(state, instanceId);
    return {
      instanceId,
      name,
      art,
      back: playerCardOwnerOf(state, instanceId) === null ? CARD_BACKS.encounter : CARD_BACKS.player,
      pile: pileOf(state, instanceId),
      facedown: false,
      sideways: card !== undefined && isLandscapeType(card.type),
      place: {
        near: nearOf(state, instanceId),
        // A narrow card has room for little: what the pick comes to first, whom the card is engaged with last.
        caption: [
          ...(warning ? [warning] : []),
          ...lines.filter((line) => outcome?.includes(line)),
          ...(statuses ? [statusLine(statuses)] : []),
          ...lines.filter((line) => !outcome?.includes(line)),
        ],
      },
    };
  });
  const picked = new Set([...asked.optionIds].flatMap(([id, option]) => (selected.includes(option) ? [id] : [])));
  return { optionIds: asked.optionIds, picked, cards };
}
