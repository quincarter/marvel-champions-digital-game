/**
 * Which deck a copy came from, and whether its record carries on (issue #1827 §1.3). The link is on the copy itself
 * (`Deck.lineage`): each deck it came from, as it stood when it was copied. Nothing is looked up in those decks, so one
 * that was edited since, deleted, removed with its pack or dropped by a sync changes nothing, and links can't loop.
 *
 * No game moves. A game belongs to the one deck it is filed under (`rawDeckKeyOfSeat`, or the deck it was assigned to);
 * a copy's record also shows the games its ancestors had **started before the copy was made**. Two copies of one deck
 * both show them, and every total is counted by game, so it counts them once. The start is compared, not `updatedAt`,
 * which a summary backfill raises.
 */
import { CATALOG_REPRINTS, type Deck, type DeckAncestor, type DeckCardEntry, type DeckLineage } from "@mc/content";
import { resolveDeckAssignments, type AssignedKeys, type DeckAssignments } from "../platform/deck-assignments.js";
import { deckKeyOf, deckKeyToString } from "./deck-attribution.js";

/** A copy with this many changed cards or fewer keeps its record unless the player says otherwise. */
export const KEEP_RECORD_CHANGES = 5;
/** How many decks back a line goes: about 1 KB each in the deck's row. */
export const MAX_ANCESTORS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The same card in another product is the same card. */
function firstPrintOf(cardId: string): string {
  let id = cardId;
  for (let hops = 0; hops < 10 && CATALOG_REPRINTS[id] !== undefined; hops++) id = CATALOG_REPRINTS[id]!;
  return id;
}

export interface ListedCards {
  /** One entry per title, or per copy with a quantity of 1. */
  readonly cards: readonly DeckCardEntry[];
  readonly identityPrinting?: string | undefined;
}

export interface CardChange {
  readonly cardId: string;
  readonly quantity: number;
}

export interface ListChanges {
  readonly added: readonly CardChange[];
  readonly removed: readonly CardChange[];
  readonly printing: boolean;
  /** A swap is one change, and so is another printing of the hero; another printing of a card is none. */
  readonly count: number;
}

const countsOf = (cards: readonly DeckCardEntry[]): Map<string, { cardId: string; quantity: number }> => {
  const out = new Map<string, { cardId: string; quantity: number }>();
  for (const { cardId, quantity } of cards) {
    if (!(quantity > 0)) continue;
    const key = firstPrintOf(cardId as string);
    const had = out.get(key);
    if (had) had.quantity += quantity;
    else out.set(key, { cardId: cardId as string, quantity });
  }
  return out;
};

/** What changed from `before` to `after`. */
export function listChangesOf(before: ListedCards, after: ListedCards): ListChanges {
  const [old, now] = [countsOf(before.cards), countsOf(after.cards)];
  const more = (a: typeof old, b: typeof old): CardChange[] =>
    [...a].flatMap(([key, { cardId, quantity }]) => {
      const extra = quantity - (b.get(key)?.quantity ?? 0);
      return extra > 0 ? [{ cardId, quantity: extra }] : [];
    });
  const [added, removed] = [more(now, old), more(old, now)];
  const sum = (list: readonly CardChange[]): number => list.reduce((total, change) => total + change.quantity, 0);
  const printing = (before.identityPrinting ?? null) !== (after.identityPrinting ?? null);
  return { added, removed, printing, count: Math.max(sum(added), sum(removed)) + (printing ? 1 : 0) };
}

/** One text per card list: two lists with the same one are the same version, whatever their order. */
export const listKeyOf = (list: ListedCards): string =>
  JSON.stringify([
    list.identityPrinting ?? null,
    [...countsOf(list.cards)].map(([key, { quantity }]) => `${key}x${quantity}`).sort(),
  ]);

/** One text per version of a deck: its card list and its aspects. */
export const versionKeyOf = (list: ListedCards & { readonly aspects: readonly string[] }): string =>
  `${[...list.aspects].sort().join("+")}|${listKeyOf(list)}`;

const isAncestor = (value: unknown): value is DeckAncestor => {
  const a = (value ?? {}) as Partial<Record<keyof DeckAncestor, unknown>>;
  return (
    typeof a.key === "string" &&
    typeof a.name === "string" &&
    typeof a.at === "number" &&
    Number.isFinite(a.at) &&
    typeof a.identityCardId === "string" &&
    Array.isArray(a.aspects) &&
    Array.isArray(a.cards) &&
    a.cards.every((c: unknown) => {
      const line = (c ?? {}) as { cardId?: unknown; quantity?: unknown };
      return typeof line.cardId === "string" && typeof line.quantity === "number";
    })
  );
};

/** A deck's line as far as it can be read: a row from a sync or a save file is not checked before it is stored. */
export function lineageOf(deck: Pick<Deck, "id" | "source" | "lineage">): DeckLineage | null {
  const raw = deck.lineage as unknown as { keep?: unknown; chosen?: unknown; from?: unknown } | undefined;
  if (!raw || !Array.isArray(raw.from)) return null;
  const seen = new Set([deckKeyToString(deckKeyOf(deck))]);
  const from = raw.from.filter(isAncestor).filter(({ key }) => !seen.has(key) && seen.add(key));
  return from.length === 0
    ? null
    : { keep: raw.keep === true, ...(raw.chosen === true ? { chosen: true as const } : {}), from };
}

/** What a copy of `parent` made at `at` comes from: it, and what its own record carries on from. */
export function lineageOfCopy(
  parent: Pick<
    Deck,
    "id" | "name" | "source" | "identityCardId" | "aspects" | "cards" | "identityPrinting" | "lineage"
  >,
  at: number,
): DeckLineage {
  const line = lineageOf(parent);
  const nearest: DeckAncestor = {
    key: deckKeyToString(deckKeyOf(parent)),
    name: parent.name,
    at,
    identityCardId: parent.identityCardId,
    aspects: [...parent.aspects],
    cards: parent.cards.map(({ cardId, quantity }) => ({ cardId, quantity })),
    ...(parent.identityPrinting !== undefined ? { identityPrinting: parent.identityPrinting } : {}),
  };
  return { keep: true, from: [nearest, ...(line?.keep ? line.from : [])].slice(0, MAX_ANCESTORS) };
}

const sameHeroAndAspects = (deck: Deck, from: DeckAncestor): boolean =>
  deck.identityCardId === from.identityCardId &&
  [...deck.aspects].sort().join() === [...(from.aspects as readonly string[])].sort().join();

/** How many cards `deck` changed from the deck it was copied from, or null when it is no copy. */
export function changesFromParent(deck: Deck): number | null {
  const parent = lineageOf(deck)?.from[0];
  return parent ? listChangesOf(parent, deck).count : null;
}

/** Whether the player is asked at all: another hero or aspect is another deck, unless it already carries on. */
export function canKeepRecord(deck: Deck, started: boolean): boolean {
  const line = lineageOf(deck);
  return line !== null && (sameHeroAndAspects(deck, line.from[0]!) || (started && line.keep));
}

/**
 * `deck` as Save stores it: until it is played or the player chose, `keep` follows how much changed. From its first game
 * on the answer stands, so later edits never drop a record the player has seen.
 */
export function settleLineage(deck: Deck, started: boolean): Deck {
  const line = lineageOf(deck);
  if (!line || started) return deck;
  if (!sameHeroAndAspects(deck, line.from[0]!)) return { ...deck, lineage: { keep: false, from: line.from } };
  if (line.chosen) return deck;
  return { ...deck, lineage: { ...line, keep: changesFromParent(deck)! <= KEEP_RECORD_CHANGES } };
}

/** `deck` with the player's own answer. */
export function withRecordKept(deck: Deck, keep: boolean): Deck {
  const line = lineageOf(deck);
  return line ? { ...deck, lineage: { keep, chosen: true, from: line.from } } : deck;
}

/**
 * When a copy made `now` is dated, given the newest start among the parent's games already here: after all of them, so
 * a game from a device whose clock runs ahead still counts as played before. A clock more than a day out is not believed.
 */
export const copiedAt = (now: number, newestStart: number | null): number =>
  newestStart !== null && newestStart >= now && newestStart < now + DAY_MS ? newestStart + 1 : now;

/** The lineage with its nearest copy dated by `copiedAt`. */
export function redated(deck: Deck, newestStart: number | null): Deck {
  const line = lineageOf(deck);
  if (!line) return deck;
  const [nearest, ...rest] = line.from;
  const at = copiedAt(nearest!.at, newestStart);
  return at === nearest!.at ? deck : { ...deck, lineage: { ...line, from: [{ ...nearest!, at }, ...rest] } };
}

/**
 * By deck key, the record keys whose games carry on in that deck, each with the time they must have started before.
 * A seat of such a key that already belongs to the deck itself (its games were assigned to it) is its own.
 */
export type Carries = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** Which deck each record counts in now, and which records each copy carries on. */
export interface RecordLinks {
  readonly assigned: AssignedKeys;
  readonly carries: Carries;
}

export const NO_LINKS: RecordLinks = { assigned: {}, carries: {} };

/** The record keys that carry on in `deck`, kept or not (`carriesOf` takes only the kept ones). */
export function carriedKeysOf(
  deck: Pick<Deck, "id" | "source" | "lineage">,
  stored: DeckAssignments,
  isLive: (key: string) => boolean,
): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  let before = Infinity;
  for (const { key, at } of lineageOf(deck)?.from ?? []) {
    // A later copy can't have got more of its grandparent than its parent had.
    before = Math.min(before, at);
    // The ancestor's own games, and the old ones assigned to it, whether or not it still exists.
    const assigned = resolveDeckAssignments(stored, (other) => other === key || isLive(other));
    for (const raw of [key, ...Object.keys(assigned).filter((from) => assigned[from] === key)])
      out[raw] = Math.max(out[raw] ?? -Infinity, before);
  }
  return out;
}

export function carriesOf(decks: readonly Deck[], stored: DeckAssignments, isLive: (key: string) => boolean): Carries {
  return Object.fromEntries(
    decks
      .filter((deck) => lineageOf(deck)?.keep)
      .map((deck) => [deckKeyToString(deckKeyOf(deck)), carriedKeysOf(deck, stored, isLive)]),
  );
}

/** The decks a seat's game carries on in, besides `owner`, the one it belongs to. */
export function carriedInto(
  carries: Carries,
  raw: string | null,
  owner: string | null,
  startedAt: number,
): readonly string[] {
  if (raw === null) return [];
  return Object.keys(carries).filter((deck) => deck !== owner && startedAt < (carries[deck]![raw] ?? -Infinity));
}
