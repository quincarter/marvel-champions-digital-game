/**
 * Which deck a campaign seat plays (issue #1655). The campaign owns a copy of the deck's contents (design Q5), so on its
 * own a campaign game says nothing of the deck it came from, and Your stats filed it apart from that deck's other games.
 * The run keeps the deck's id (and its name) beside the seats, `CampaignRecord.seatDecks`, and `launchConfig` puts them on
 * each game's seats as an ordinary game's have (`corePlayerFromDeck`). Provenance only: nothing reads the deck back
 * through the id, so changing or deleting the saved deck never changes the run.
 */
import type { CorePlayer } from "@mc/cards";
import type { Deck } from "@mc/content";
import { removedCardIdsOf } from "@mc/engine";
import { isCommunityDeckId } from "../view/community-deck-id.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { ReplacedCard } from "../view/name-conflicts.js";

/** The deck a seat's copy was taken from: a saved or a community deck by its own id, a precon by its starter deck id. */
export interface SeatDeckSource {
  readonly deckId: string;
  /**
   * What the player calls the deck, for a saved deck of this device's player only (or a community deck's
   * published name). A precon goes by its own name, and
   * another player's deck (a guest's edit, a copy of someone else's run) by its id alone, as in a room's own games.
   */
  readonly deckName?: string;
  /**
   * A deck that is nobody's own, a precon or a tested community deck: it counts for whoever plays the seat. Recorded as
   * the deck is put in the seat, so it holds after its pack is removed, as the run itself does.
   */
  readonly shared?: true;
  /** The cards replaced in the run's copy as it was signed: the deck itself still has the ones they took the place of. */
  readonly replaced?: readonly ReplacedCard[];
  /**
   * The deck's own identity printing, null for the main one: a pack's option can leave it out of the run, and a deck
   * loaded later plays the one its seat was signed with. Absent where it is not known, or is a precon's (`listOf`).
   */
  readonly printing?: string | null;
}

/** The source of a seat that plays `deck`. A precon keeps its starter deck id, as a room's seat does (`roomDeckOf`). */
export function seatDeckSourceOf(deck: Pick<Deck, "id" | "name" | "source" | "identityPrinting">): SeatDeckSource {
  if (deck.source.kind === "precon") return { deckId: deck.source.starterDeckId as string, shared: true };
  const own = { deckId: deck.id as string, deckName: deck.name, printing: deck.identityPrinting ?? null };
  return isCommunityDeckId(own.deckId) ? { ...own, shared: true } : own;
}

/** `source` as the run records it, when all that is known of the deck is its id (an online edit). */
export function seatDeckSourceKnown(
  source: SeatDeckSource | null | undefined,
  isPrecon: (deckId: string) => boolean,
): SeatDeckSource | null | undefined {
  if (!source || !(isCommunityDeckId(source.deckId) || isPrecon(source.deckId))) return source;
  return { ...source, shared: true };
}

/** `CampaignRecord.seatDecks` for a new run's seats, numbered from 1 as the log numbers them. */
export function seatDecksOf(
  seats: readonly {
    readonly deck: Pick<Deck, "id" | "name" | "source" | "identityPrinting">;
    readonly replaced?: readonly ReplacedCard[];
  }[],
): Readonly<Record<string, SeatDeckSource>> {
  return Object.fromEntries(
    seats.map(({ deck, replaced = [] }, index) => [
      String(index + 1),
      { ...seatDeckSourceOf(deck), ...(replaced.length > 0 ? { replaced } : {}) },
    ]),
  );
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

/**
 * `record` with each of this device's saved decks under the name it has now; `nameOf` answers undefined for any other id.
 * A deleted deck keeps its last name. In a copy of the run that came without names, this is what tells the player's own.
 */
export async function withCurrentDeckNames(
  record: CampaignRecord,
  nameOf: (deckId: string) => Promise<string | undefined>,
): Promise<CampaignRecord> {
  if (!record.seatDecks) return record;
  const seatDecks = await Promise.all(
    Object.entries(record.seatDecks).map(async ([seat, source]) => {
      const deckName = await nameOf(source.deckId).catch(() => undefined);
      return [seat, deckName === undefined ? source : { ...source, deckName }] as const;
    }),
  );
  return { ...record, seatDecks: Object.fromEntries(seatDecks) };
}

/**
 * The list a seat's deck has itself, as `CorePlayer.ownList`: the cards replaced at signing put back, as far as the run
 * still has their replacements. A copy the campaign granted is not one of those. A replacement the campaign removed since
 * (`gone`) left with every copy, so all of its cards go back.
 */
function ownListOf(
  player: Extract<CorePlayer, { readonly deck: readonly string[] }>,
  replaced: readonly ReplacedCard[],
  granted: readonly string[],
  gone: ReadonlySet<string>,
): Pick<typeof player, "ownList"> {
  let list = [...(player.ownList ?? player.deck)];
  let put = 0;
  for (const { from, to, copies } of [...replaced].reverse()) {
    if (gone.has(to)) {
      list = [...list.filter((id) => id !== to), ...Array<string>(copies).fill(from)];
      put += copies;
      continue;
    }
    const held = list.filter((id) => id === to).length - granted.filter((id) => id === to).length;
    for (let left = Math.min(copies, held); left > 0; left--, put++) list[list.indexOf(to)] = from;
  }
  return put > 0 ? { ownList: list } : {};
}

/**
 * The game's seats, each naming the deck its campaign seat plays; `config.players` is in the order of `record.seats`.
 * A precon's or a community deck's id goes on any seat. A saved deck counts only for the player it belongs to:
 * - a seat this device plays (`mine`) names this device's own decks (`SeatDeckSource.deckName`), never another player's;
 * - another player's seat carries the id alone, for their own device to know their deck by, unless the deck is this
 *   device's, which can be nobody else's.
 * A seat that names its deck also says which list and printing that deck has, where the run was signed with another.
 */
export function withSeatDecksNamed(
  players: readonly CorePlayer[],
  record: Pick<CampaignRecord, "seats" | "seatDecks" | "attempt" | "removedFromCampaign">,
  mine: (seatNumber: number) => boolean = () => true,
): readonly CorePlayer[] {
  const gone = removedCardIdsOf(record.removedFromCampaign);
  return players.map((player, index) => {
    const seatNumber = record.seats[index]?.seatNumber;
    const source = record.seatDecks?.[String(seatNumber)];
    if (seatNumber === undefined || !source || "starterDeckId" in player) return player;
    const { deckId, deckName, shared, printing } = source;
    const own = deckName !== undefined;
    if (!shared && own !== mine(seatNumber)) return player;
    const granted = (record.attempt?.input.seats[index]?.grantedCardIds ?? []) as readonly string[];
    return {
      ...player,
      ...ownListOf(player, source.replaced ?? [], granted, gone),
      ...(printing !== undefined && printing !== (player.identityPrinting ?? null) ? { ownPrinting: printing } : {}),
      deckId,
      ...(deckName ? { deckName } : {}),
    };
  });
}

/** The decks as another player's copy of the run may hold them: without the names, which their owner typed (`withoutDeckNames`). */
export function seatDecksWithoutNames(
  decks: Readonly<Record<string, SeatDeckSource>>,
): Readonly<Record<string, SeatDeckSource>> {
  return Object.fromEntries(Object.entries(decks).map(([seat, { deckName: _typed, ...source }]) => [seat, source]));
}
