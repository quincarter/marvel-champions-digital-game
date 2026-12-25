/**
 * What the stall keeper says on the Market (#1682): one greeting picked from the run, and a short reaction to the cart. Flavour
 * only: every name and number comes from the caller's model, and nothing here decides what can be bought.
 */

/** A seat as the keeper knows it: who plays it, what they carry and the last card they bought at a stall before this visit. */
export interface KeeperSeat {
  readonly seatNumber: number;
  readonly hero: string;
  readonly units: number;
  readonly lastBought: string | null;
}

export type KeeperLine =
  | { readonly kind: "lost"; readonly hero: string; readonly cardId: string }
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
  /** The cheapest card still on the shelf; null when the stall is sold out. */
  readonly cheapest: number | null;
}

/**
 * The greeting, by this order: cards just lost at the museum, someone who can afford nothing, the first visit, what a hero
 * bought before, several heroes with money, and otherwise a plain welcome back. The active seat is preferred wherever more
 * than one seat fits.
 */
export function keeperGreetingOf(input: KeeperGreetingInput): KeeperLine | null {
  const { seats, cheapest } = input;
  const ordered = [...seats].sort(
    (a, b) => Number(b.seatNumber === input.activeSeatNumber) - Number(a.seatNumber === input.activeSeatNumber),
  );
  const active = ordered[0];
  if (!active) return null;
  const lost = input.lostAtMuseum.at(-1);
  if (lost !== undefined) return { kind: "lost", hero: active.hero, cardId: lost };
  const broke = cheapest === null ? undefined : ordered.find((seat) => seat.units < cheapest);
  if (broke) return { kind: "broke", hero: broke.hero };
  if (input.firstVisit) return { kind: "first", hero: active.hero };
  const buyer = ordered.find((seat) => seat.lastBought !== null);
  if (buyer) return { kind: "bought", hero: buyer.hero, cardId: buyer.lastBought! };
  const other = cheapest === null ? undefined : ordered.slice(1).find((seat) => seat.units >= cheapest);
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

/** What the keeper says about a card going in the cart, or null: emptying the wallet, then a top shelf card, then the first pick. */
export function keeperReactionOf(input: KeeperReactionInput): KeeperLine | null {
  if (input.left === 0) return { kind: "cleanedOut" };
  const prices = [...input.prices].sort((a, b) => a - b);
  const top = prices[Math.max(0, prices.length - TOP_SHELF_PRICES)];
  if (top !== undefined && input.added.price >= top) return { kind: "topShelf", cardId: input.added.cardId };
  return input.cartSize === 1 ? { kind: "firstPick" } : null;
}
