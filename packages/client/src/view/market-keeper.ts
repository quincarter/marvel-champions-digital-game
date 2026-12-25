/**
 * What the stall keeper says on the Market (#1682): one greeting picked from the run, and a short reaction to the cart. Flavour
 * only: every name and number comes from the caller's model, and nothing here decides what can be bought.
 */

/** What each of two heroes must carry for the keeper to call them both flush. */
export const FLUSH_UNITS = 3;

/** A seat as the keeper knows it: who plays it, what they carry and hold, and the last card they bought before this visit. */
export interface KeeperSeat {
  readonly seatNumber: number;
  readonly hero: string;
  /** Units when this visit began. */
  readonly unitsBefore: number;
  /** Units now, after anything bought during this visit. */
  readonly units: number;
  readonly lastBought: string | null;
  /** The cards of this seat's deck and grants. */
  readonly holds: readonly string[];
  /** This seat's own cards in The Collection, as the log records them; null for a run from before it did. */
  readonly lost: readonly string[] | null;
}

export type KeeperLine =
  /** `hero` is null for a card the log gives no seat; in a run with no such record, one no seat or several hold. */
  | { readonly kind: "lost"; readonly hero: string | null; readonly cardId: string }
  | { readonly kind: "broke"; readonly hero: string }
  | { readonly kind: "first"; readonly hero: string }
  | { readonly kind: "bought"; readonly hero: string; readonly cardId: string }
  | { readonly kind: "several"; readonly hero: string; readonly other: string }
  | { readonly kind: "back"; readonly hero: string }
  /** Names whoever is shopping, filled in where the words are made. */
  | { readonly kind: "cleanedOut" }
  | { readonly kind: "topShelf"; readonly cardId: string }
  | { readonly kind: "firstPick" };

export interface KeeperGreetingInput {
  readonly seats: readonly KeeperSeat[];
  /** The seat shopping now: the one spoken to where the line could name any. */
  readonly activeSeatNumber: number;
  /** The first Market of the run. */
  readonly firstVisit: boolean;
  /** The cards the Collection took, when this visit comes straight from the museum; empty otherwise. */
  readonly lostAtMuseum: readonly string[];
}

/**
 * The lost card to speak of: the last one the shopper lost, else the last one a seat is known to have lost, else the last one.
 * The log's own record says who lost what. A run from before it did is guessed from the decks, naming only a single holder.
 */
function lostLineOf(lost: readonly string[], ordered: readonly KeeperSeat[]): KeeperLine | null {
  const recorded = ordered.some((seat) => seat.lost !== null);
  const owned = [...lost].reverse().flatMap((cardId) => {
    const owners = ordered.filter((seat) => (recorded ? (seat.lost ?? []) : seat.holds).includes(cardId));
    return owners.length === 1 || (recorded && owners.length > 1) ? [{ cardId, owner: owners[0]! }] : [];
  });
  const found = owned.find(({ owner }) => owner === ordered[0]) ?? owned[0];
  if (found) return { kind: "lost", hero: found.owner.hero, cardId: found.cardId };
  const last = lost.at(-1);
  return last === undefined ? null : { kind: "lost", hero: null, cardId: last };
}

/**
 * The greeting, by this order: cards just lost at the museum, someone who came with no units, the first visit, what a hero
 * bought before, the shopper and another flush, and otherwise a plain welcome back. The active seat is preferred wherever more
 * than one seat fits.
 */
export function keeperGreetingOf(input: KeeperGreetingInput): KeeperLine | null {
  const { seats } = input;
  const ordered = [...seats].sort(
    (a, b) => Number(b.seatNumber === input.activeSeatNumber) - Number(a.seatNumber === input.activeSeatNumber),
  );
  const active = ordered[0];
  if (!active) return null;
  const lost = lostLineOf(input.lostAtMuseum, ordered);
  if (lost) return lost;
  const broke = ordered.find((seat) => seat.unitsBefore === 0 && seat.units === 0);
  if (broke) return { kind: "broke", hero: broke.hero };
  if (input.firstVisit) return { kind: "first", hero: active.hero };
  const buyer = ordered.find((seat) => seat.lastBought !== null);
  if (buyer) return { kind: "bought", hero: buyer.hero, cardId: buyer.lastBought! };
  const other = active.units >= FLUSH_UNITS ? ordered.slice(1).find((seat) => seat.units >= FLUSH_UNITS) : undefined;
  if (other) return { kind: "several", hero: active.hero, other: other.hero };
  return { kind: "back", hero: active.hero };
}

/** How many of the stall's highest prices count as its top shelf. */
const TOP_SHELF_PRICES = 3;

export interface KeeperReactionInput {
  /** The card just put in the cart. */
  readonly added: { readonly cardId: string; readonly price: number };
  /** The cart's cards, the added one included. */
  readonly cartSize: number;
  /** The shopper's units left once everything in the cart is paid for. */
  readonly left: number;
  /** Every price the stall sells. */
  readonly prices: readonly number[];
}

/**
 * What the keeper says about a card going in the cart, or null: emptying the wallet, then a top shelf card, then the
 * first pick.
 */
export function keeperReactionOf(input: KeeperReactionInput): KeeperLine | null {
  if (input.left === 0) return { kind: "cleanedOut" };
  const prices = [...input.prices].sort((a, b) => a - b);
  const top = prices[Math.max(0, prices.length - TOP_SHELF_PRICES)];
  if (top !== undefined && input.added.price >= top) return { kind: "topShelf", cardId: input.added.cardId };
  return input.cartSize === 1 ? { kind: "firstPick" } : null;
}
