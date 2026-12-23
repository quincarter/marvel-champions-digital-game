/**
 * Which seats of a game count for this player's decks, and the record key a seat's `deckId` files its game under. A precon dealt as an explicit card list (a campaign seat, a room
 * seat, a precon whose cards a pack changed) carries its starter deck id as its `deckId`, so it is keyed as the precon and
 * its games sit with the ones played with `{ starterDeckId }` (issue #1655). Any other id is a saved deck's.
 */
import type { SaveMeta } from "../engine/game-storage.js";
import { mySeatsOf } from "../engine/room-play.js";
import type { DeckKey } from "./results-history.js";

export const deckKeyOfId = (deckId: string, isPrecon: (id: string) => boolean): DeckKey =>
  isPrecon(deckId) ? { kind: "starter", starterDeckId: deckId } : { kind: "custom", deckId };

/** Whether the seat at `index` of the game's config is this device's (every seat, unless it is a room row). */
export const isMySeatIndex = (meta: SaveMeta, index: number): boolean =>
  mySeatsOf(meta).includes(`p${index + 1}` as never);
