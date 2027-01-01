/**
 * Which seats of a game count for this player's decks, and the record key a deck or a seat's `deckId` files its games
 * under. A precon dealt as an explicit card list (a campaign seat, a room seat, a precon whose cards a pack changed)
 * carries its starter deck id as its `deckId`, so it is keyed as the precon and its games sit with the ones played with
 * `{ starterDeckId }` (issue #1655). Any other id is a saved deck's.
 */
import type { Deck } from "@mc/content";
import type { SaveMeta } from "../engine/game-storage.js";
import { mySeatsOf } from "../engine/room-play.js";
import type { DeckKey } from "./results-history.js";

/** `deck`'s record key: the same one its games' seats resolve to. */
export const deckKeyOf = (deck: Pick<Deck, "id" | "source">): DeckKey =>
  deck.source.kind === "precon"
    ? { kind: "starter", starterDeckId: deck.source.starterDeckId as string }
    : { kind: "custom", deckId: deck.id as string };

export const deckKeyOfId = (deckId: string, isPrecon: (id: string) => boolean): DeckKey =>
  isPrecon(deckId) ? { kind: "starter", starterDeckId: deckId } : { kind: "custom", deckId };

/** Whether the seat at `index` of the game's config is this device's (every seat, unless it is a room row). */
export const isMySeatIndex = (meta: SaveMeta, index: number): boolean =>
  mySeatsOf(meta).includes(`p${index + 1}` as never);

/** The key of games no deck can be told for (a save from before decks had ids): its hero and aspects. */
export const looseDeckKeyOf = (identityCardId: string, aspects: readonly string[]): string =>
  `loose:${identityCardId}:${[...aspects].sort().join("+")}`;

/** The loose key of the seat at `index`, or null when the game names no hero for it. */
function looseKeyOfSeat(meta: SaveMeta, index: number): string | null {
  const seat = meta.summary?.seats?.[index];
  const player = meta.config.players[index];
  const listed = player && !("starterDeckId" in player) ? player : undefined;
  const identity = seat?.identityCardId ?? listed?.identityCardId;
  return identity ? looseDeckKeyOf(identity, seat?.aspects ?? listed?.aspects ?? []) : null;
}

/**
 * The record key the seat at `index` is filed under, before any move to another deck (#1827): its starter deck, else
 * its deck id (a precon's or a saved deck's), else the loose key of its hero and aspects. The summary's record of the
 * seat comes first, then the game's own config. Every reader files and moves games by this one key.
 */
export function rawDeckKeyOfSeat(meta: SaveMeta, index: number, isPrecon: (id: string) => boolean): string | null {
  const seat = meta.summary?.seats?.[index];
  const player = meta.config.players[index];
  const starter = seat?.starterDeckId ?? (player && "starterDeckId" in player ? player.starterDeckId : undefined);
  if (starter) return `starter:${starter}`;
  const deckId = seat?.deckId ?? (player && "deckId" in player ? player.deckId : undefined);
  // A pack's precon is still one once the pack is removed: the game carries the packs it was played with.
  const precon = (id: string): boolean =>
    isPrecon(id) || (meta.config.packs ?? []).some((pack) => pack.decks?.some((deck) => (deck.id as string) === id));
  if (deckId) return precon(deckId) ? `starter:${deckId}` : `custom:${deckId}`;
  return looseKeyOfSeat(meta, index);
}
