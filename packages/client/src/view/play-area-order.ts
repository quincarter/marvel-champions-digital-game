/**
 * The order a play area is drawn in (#768, #1584). A view preference only: the engine's `player.playArea` keeps the
 * order cards entered play, and the board model sorts what it hands the scene. Every sort is stable. Past its own key,
 * every order but "as played" puts copies of the same card side by side (#1584: three Symbiote upgrades read as one
 * group), where the first copy to enter play stands; what is left ties by the order the cards entered play.
 */
import { PLAY_AREA_ORDER_VALUES, type PlayAreaOrder } from "../settings.js";
import { aspectRankOf } from "./aspect-order.js";

/** What a sort reads off one card. */
export interface PlayAreaSortKey {
  readonly type: string | undefined;
  /** The printed cost; null for a card with none. */
  readonly cost: number | null;
  /** The name shown. */
  readonly name: string;
  /** The printed aspect (`hero:<id>` for a hero's own cards); undefined for a card with none (an encounter card). */
  readonly aspect?: string | undefined;
  /** What makes two cards copies of each other (the same printed card, reprints too). Undefined groups with nothing. */
  readonly copyOf?: string | undefined;
}

/**
 * "By type" groups: allies, then supports, then upgrades, then events and resources (in a hand, #1584), then every other
 * type together (a card treated as something else sorts under the type it reads as).
 */
export const PLAY_AREA_TYPE_ORDER: readonly string[] = ["ally", "support", "upgrade", "event", "resource"];

const rankIn = (order: readonly string[], value: string | undefined): number => {
  const rank = value === undefined ? -1 : order.indexOf(value);
  return rank === -1 ? order.length : rank;
};

const typeRank = (type: string | undefined): number => rankIn(PLAY_AREA_TYPE_ORDER, type);

const costOrder = (a: number | null, b: number | null): number => {
  // A card with no printed cost goes last.
  const left = a ?? Number.POSITIVE_INFINITY;
  const right = b ?? Number.POSITIVE_INFINITY;
  return left === right ? 0 : left < right ? -1 : 1;
};

/**
 * What makes two cards copies for the play area's grouping: the printed type, name and subtitle. A reprint is its own
 * card id (a Basic card in every pack it comes in), so the id would leave two printings of one card apart.
 */
export function playAreaCopyKeyOf(card: {
  readonly type: string;
  readonly name: string;
  readonly subtitle?: string | undefined;
}): string {
  return [card.type, card.name, card.subtitle ?? ""].join("|");
}

/** `items` in the order `order` asks for: a new array, the input untouched; "played" returns them as given. */
export function sortPlayArea<T>(
  items: readonly T[],
  order: PlayAreaOrder,
  keyOf: (item: T) => PlayAreaSortKey,
): readonly T[] {
  if (order === "played") return items;
  const firstCopy = new Map<string, number>();
  const keyed = items.map((item, index) => {
    const key = keyOf(item);
    if (key.copyOf !== undefined && !firstCopy.has(key.copyOf)) firstCopy.set(key.copyOf, index);
    return { item, index, key };
  });
  // Where a card's copies stand: the first copy's place in play.
  const groupAt = (entry: (typeof keyed)[number]): number =>
    entry.key.copyOf === undefined ? entry.index : firstCopy.get(entry.key.copyOf)!;
  const compare = (a: (typeof keyed)[number], b: (typeof keyed)[number]): number => {
    switch (order) {
      case "type":
        return typeRank(a.key.type) - typeRank(b.key.type);
      case "cost":
        return costOrder(a.key.cost, b.key.cost);
      case "aspect":
        // "By aspect" groups as the deck builder does (`view/aspect-order.ts`), each aspect's cards as "by type" lays them out.
        return aspectRankOf(a.key.aspect) - aspectRankOf(b.key.aspect) || typeRank(a.key.type) - typeRank(b.key.type);
      case "name":
        return a.key.name.localeCompare(b.key.name, undefined, { sensitivity: "base", numeric: true });
    }
  };
  return keyed.sort((a, b) => compare(a, b) || groupAt(a) - groupAt(b) || a.index - b.index).map((entry) => entry.item);
}

/** The order after `order`, for the play area's and the hand's Sort buttons: each in turn, then back to "as played". */
export function nextPlayAreaOrder(order: PlayAreaOrder): PlayAreaOrder {
  const at = PLAY_AREA_ORDER_VALUES.indexOf(order);
  return PLAY_AREA_ORDER_VALUES[(at + 1) % PLAY_AREA_ORDER_VALUES.length]!;
}
