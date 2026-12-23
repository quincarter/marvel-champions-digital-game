/**
 * Which deck a campaign seat plays (issue #1655). The campaign owns a copy of the deck's contents (design Q5), so on its
 * own a campaign game says nothing of the deck it came from, and Your stats filed it apart from that deck's other games.
 * The run keeps the deck's id (and its name) beside the seats, `CampaignRecord.seatDecks`, and `launchConfig` puts them on
 * each game's seats as an ordinary game's have (`corePlayerFromDeck`). Provenance only: nothing reads the deck back
 * through the id, so changing or deleting the saved deck never changes the run.
 */
import type { CorePlayer } from "@mc/cards";
import type { Deck } from "@mc/content";
import type { CampaignRecord } from "../engine/campaign-storage.js";

/** The deck a seat's copy was taken from: a saved deck by its own id and name, a precon by its starter deck id. */
export interface SeatDeckSource {
  readonly deckId: string;
  /** What the player called the deck; absent for a precon, which goes by its own name. */
  readonly deckName?: string;
}

/** The source of a seat that plays `deck`. A precon keeps its starter deck id, as a room's seat does (`roomDeckOf`). */
export function seatDeckSourceOf(deck: Pick<Deck, "id" | "name" | "source">): SeatDeckSource {
  return deck.source.kind === "precon"
    ? { deckId: deck.source.starterDeckId as string }
    : { deckId: deck.id as string, deckName: deck.name };
}

/** `CampaignRecord.seatDecks` for a new run's seats, numbered from 1 as the log numbers them. */
export function seatDecksOf(
  decks: readonly Pick<Deck, "id" | "name" | "source">[],
): Readonly<Record<string, SeatDeckSource>> {
  return Object.fromEntries(decks.map((deck, index) => [String(index + 1), seatDeckSourceOf(deck)]));
}

/**
 * `record` with seat `seatNumber`'s deck set to `source`; null forgets it (a deck built for the run, from no other), and
 * undefined leaves it, since an edit of the deck between games is still that deck.
 */
export function withSeatDeckSource(
  record: CampaignRecord,
  seatNumber: number,
  source: SeatDeckSource | null | undefined,
): CampaignRecord {
  if (source === undefined) return record;
  const { seatDecks: held, ...rest } = record;
  const key = String(seatNumber);
  const kept = Object.fromEntries(Object.entries(held ?? {}).filter(([seat]) => seat !== key));
  const next = source ? { ...kept, [key]: source } : kept;
  return Object.keys(next).length > 0 ? { ...rest, seatDecks: next } : rest;
}

/** The game's seats, each naming the deck its campaign seat plays; `config.players` is in the order of `record.seats`. */
export function withSeatDecksNamed(
  players: readonly CorePlayer[],
  record: Pick<CampaignRecord, "seats" | "seatDecks">,
): readonly CorePlayer[] {
  return players.map((player, index) => {
    const source = record.seatDecks?.[String(record.seats[index]?.seatNumber)];
    if (!source || "starterDeckId" in player) return player;
    return { ...player, deckId: source.deckId, ...(source.deckName ? { deckName: source.deckName } : {}) };
  });
}

/** The decks as another player's copy of the run may hold them: without the names, which their owner typed (`withoutDeckNames`). */
export function seatDecksWithoutNames(
  decks: Readonly<Record<string, SeatDeckSource>>,
): Readonly<Record<string, SeatDeckSource>> {
  return Object.fromEntries(Object.entries(decks).map(([seat, { deckId }]) => [seat, { deckId }]));
}
