/**
 * Which seats of a game count for this player's decks, and the record key a deck or a seat's `deckId` files its games
 * under. A precon dealt as an explicit card list (a campaign seat, a room seat, a precon whose cards a pack changed)
 * carries its starter deck id as its `deckId`, so it is keyed as the precon and its games sit with the ones played with
 * `{ starterDeckId }` (issue #1655). Any other id is a saved deck's.
 */
import type { CardId, Deck } from "@mc/content";
import { CARDS_BY_ID } from "../content/pool.js";
import type { SaveMeta } from "../engine/game-storage.js";
import { mySeatsOf } from "../engine/room-play.js";
import type { DeckKey } from "./results-history.js";

/** `deck`'s record key: the same one its games' seats resolve to. */
export const deckKeyOf = (deck: Pick<Deck, "id" | "source">): DeckKey =>
  deck.source.kind === "precon"
    ? { kind: "starter", starterDeckId: deck.source.starterDeckId as string }
    : { kind: "custom", deckId: deck.id as string };

/** A stable string form of `DeckKey`, safe to use as a `Map`/object key or a list `key` prop. */
export function deckKeyToString(key: DeckKey): string {
  return key.kind === "starter" ? `starter:${key.starterDeckId}` : `custom:${key.deckId}`;
}

export const deckKeyOfId = (deckId: string, isPrecon: (id: string) => boolean): DeckKey =>
  isPrecon(deckId) ? { kind: "starter", starterDeckId: deckId } : { kind: "custom", deckId };

/** Whether the seat at `index` of the game's config is this device's (every seat, unless it is a room row). */
export const isMySeatIndex = (meta: SaveMeta, index: number): boolean =>
  mySeatsOf(meta).includes(`p${index + 1}` as never);

/** The key of games no deck can be told for (a save from before decks had ids): its hero and aspects. */
export const looseDeckKeyOf = (identityCardId: string, aspects: readonly string[]): string =>
  `loose:${identityCardId}:${[...aspects].sort().join("+")}`;

const DECK_ASPECTS: ReadonlySet<string> = new Set(["aggression", "justice", "leadership", "protection", "pool"]);
/** Card types a deck is built from, as a game's summary reads a deck's aspects (`engine/game-summary.ts`). */
const DECK_TYPES: ReadonlySet<string> = new Set([
  "ally",
  "event",
  "support",
  "upgrade",
  "resource",
  "player_side_scheme",
]);

/** The aspects among a seat's config cards, read from the base pool and the game's own packs. */
function aspectsAmong(meta: SaveMeta, cards: readonly string[]): readonly string[] {
  const packCards = new Map((meta.config.packs ?? []).flatMap((pack) => pack.cards ?? []).map((c) => [c.id, c]));
  const found = new Set<string>();
  for (const id of new Set(cards)) {
    const card = CARDS_BY_ID.get(id) ?? packCards.get(id as CardId);
    if (card && DECK_TYPES.has(card.type) && "aspect" in card && DECK_ASPECTS.has(card.aspect)) found.add(card.aspect);
  }
  return [...found].sort();
}

/**
 * The aspects of the deck the seat at `index` played: the ones chosen, as the game's config records them. A hero who
 * takes cards of other aspects has more among the cards than the deck does. A config seat without them is read from its
 * own cards, and only a seat with no card list from the summary, so the answer is the same before and after a save's
 * summary is filled in.
 */
export function deckAspectsOfSeat(meta: SaveMeta, index: number): readonly string[] {
  const player = meta.config.players[index];
  const listed = player && !("starterDeckId" in player) ? player : undefined;
  if (listed?.aspects) return listed.aspects;
  if (listed?.deck?.length) return aspectsAmong(meta, listed.deck);
  return meta.summary?.seats?.[index]?.aspects ?? [];
}

/** The loose key of the seat at `index`, or null when the game names no hero for it. */
function looseKeyOfSeat(meta: SaveMeta, index: number): string | null {
  const seat = meta.summary?.seats?.[index];
  const player = meta.config.players[index];
  const listed = player && !("starterDeckId" in player) ? player : undefined;
  const identity = seat?.identityCardId ?? listed?.identityCardId;
  return identity ? looseDeckKeyOf(identity, deckAspectsOfSeat(meta, index)) : null;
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
