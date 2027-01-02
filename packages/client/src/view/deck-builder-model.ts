/**
 * The minimal deck builder's state and pure operations: pick an identity and
 * aspect(s), search/filter the pool, add/remove cards, read live legality.
 *
 * Every add/remove is a plain data transform; every legality read is a fresh
 * call to `@mc/engine`'s `validateDeck` — never a rule reimplemented here.
 * `BuilderState` is deliberately just a `Deck` plus a `name`-in-progress and a
 * filter, so "save" is "hand the `Deck` to storage" with nothing to reconcile.
 */
import { aspectRankOf } from "./aspect-order.js";
import { queryScoreOf } from "./deck-search.js";
import {
  deckFromStarterDeck,
  deckId,
  type AnyCard,
  type CardId,
  type CardType,
  type CoreAspect,
  type Deck,
  type DeckCardEntry,
  type HeroIdentityCard,
  type ResourceIconType,
  type StarterDeck,
  type Trait,
} from "@mc/content";
import {
  CHOOSABLE_ASPECTS,
  cardOfferedToDeck,
  aspectOutsideDeck,
  requiredIdentitySet,
  uniqueLabel,
  validateDeck,
  type CardPool,
  type DeckCardOffer,
  type DeckLiftSettings,
  type DeckValidation,
} from "@mc/engine";
import { isNotReadyCard } from "@mc/cards";
import { hiddenNotReadyCard } from "./not-ready-cards.js";
import { perPlayerCostOf } from "./per-player-cost.js";
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { deckHoldsCameo } from "./cameo.js";
import { lineageOfCopy } from "./deck-lineage.js";
import { t } from "../i18n/translate.js";
import { matchesClauses, parsePoolQuery, type QueryClause } from "./pool-query.js";

export interface PoolFilter {
  readonly text?: string;
  readonly aspect?: CoreAspect | "basic" | "identity" | null;
  readonly type?: CardType | null;
  readonly trait?: Trait | null;
  readonly maxCost?: number | null;
  /** Packs, by `Pack.code` (the card's `setCode`); none or empty is every pack (issue #977: pick several at once). */
  readonly packCodes?: readonly string[] | null;
  /** Release waves/cycles, by `Cycle.id` (the card's `cycleId`); none or empty is every wave. */
  readonly cycleIds?: readonly string[] | null;
  /** The quick Cost chip: exactly this cost, or `QUICK_COST_MAX` and up. A card with no printed cost never matches. */
  readonly cost?: number | null;
  /** The quick resource chip: a card with at least one of this icon (a resource card's own icons count). */
  readonly resource?: ResourceIconType | null;
  /** Search terms such as `o:2` or `kw:guard` (`pool-query.ts`), each of which a card must meet. */
  readonly clauses?: readonly QueryClause[];
  /** The card language `clauses` read besides English (issue #1655); absent: English alone. */
  readonly lang?: CardLanguage;
  /**
   * The Hero and Basic toggles beside the aspect buttons (issue #977): off hides the hero's own cards or the basic
   * cards, so "Aggression" with both off lists aggression cards alone. Either can be off with any aspect chosen.
   */
  readonly hideHero?: boolean;
  readonly hideBasic?: boolean;
  /**
   * The Locked packs toggle (issue #1302): on hides every card from a pack the player has not unlocked yet. The hero's
   * own cards always stay, so a deck for a hero built before its pack opened can still be finished. Kept as the shared
   * "My packs" switch (`progression/my-packs.ts`), not with the builder's view.
   */
  readonly hideLocked?: boolean;
  /**
   * The packs `hideLocked` hides, by `Pack.code`: worked out on the main thread from the unlocks
   * (`progression/pack-locks.ts`) and handed to the pool worker with the rest of the filter. Never kept between visits.
   */
  readonly lockedPackCodes?: readonly string[] | null;
}

/** The last quick Cost chip, "5+": this cost and every higher one. */
export const QUICK_COST_MAX = 5;

/** A card's resource icons: what it gives when spent (a resource card's own icons count). */
export const resourceIconsOf = (card: AnyCard): Readonly<Partial<Record<ResourceIconType, number>>> =>
  "producesIcons" in card && card.producesIcons
    ? card.producesIcons
    : "resourceIcons" in card && card.resourceIcons
      ? card.resourceIcons
      : {};

/**
 * One key the pool list can be ordered by. `match` is the text search's relevance, best first (only as a primary key;
 * with no search typed every card ties on it, so the list falls through to the next key).
 */
export type PoolSortKey = "match" | "name" | "cost" | "type" | "aspect" | "pack";

/**
 * The pool list's order (issue #531): a primary key, an optional secondary key for its ties, then always the name. A
 * text search only narrows the list and reorders it only under `match`, so any other order a player picked holds
 * while they type.
 */
export interface PoolSort {
  readonly primary: PoolSortKey;
  readonly secondary: PoolSortKey | null;
  /** The card language Type sorts its shown labels in (a worker has none of its own); the current one when left out. */
  readonly typeLang?: CardLanguage;
}

/** Best search match first, so a typed name lands on top; with no search typed that is alphabetical by name. */
export const DEFAULT_POOL_SORT: PoolSort = { primary: "match", secondary: null };

/** A pack's display facts, in release order — the client's `POOL_PACKS` joined to its cycle (`POOL_HERO_SHELF_PACKS`). */
export interface PackInfo {
  readonly code: string;
  readonly name: string;
  readonly cycleId: string;
  readonly cycleName: string;
}

/** A pack/cycle choice for the filter steppers. */
export interface FilterChoice {
  readonly id: string;
  readonly name: string;
  /** A pack's wave name: the pack picker lists its packs under their waves (issue #977). */
  readonly group?: string;
}

const cardsOf = (pool: CardPool): readonly AnyCard[] => (Array.isArray(pool) ? pool : Object.values(pool));

/**
 * Every hero identity in the pool, for the "pick an identity" step, sorted by name. A progressing identity (Ironheart's
 * three cards) is one hero: only the version a deck names, the first, is listed (issue #260). A hero from a not-ready
 * pack (`NOT_READY_PACK_CODES`) is left out.
 */
export function identityOptions(pool: CardPool): readonly HeroIdentityCard[] {
  return cardsOf(pool)
    .filter((card): card is HeroIdentityCard => card.type === "hero_identity")
    .filter((card) => !isNotReadyCard(card))
    .filter((card) => !card.progressingIdentity || card.progressingIdentity.versions[0] === card.id)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** How many aspects `identity` requires the deck to choose (RRG default 1; `IdentityDeckbuilding.aspectCount` overrides it). */
export function aspectCountFor(identity: HeroIdentityCard): number {
  const n = identity.deckbuilding?.aspectCount;
  return Number.isInteger(n) && (n as number) >= 1 ? (n as number) : 1;
}

/**
 * A new deck for `identity`, starting from its identity set (the engine's `requiredIdentitySet`).
 *
 * Every deck for that hero must hold those cards at their exact quantities, so the builder
 * puts them in rather than making the player add each signature card by hand; it used to start
 * empty, opening on a wall of "is missing" problems. No aspect is chosen yet, so the deck stays
 * illegal until the player picks one and fills out the rest.
 */
export function newDeck(
  identity: HeroIdentityCard,
  pool: CardPool,
  id: string,
  poolVersion: string,
  now: string,
): Deck {
  return {
    id: deckId(id),
    name: `${identity.name} (new deck)`,
    identityCardId: identity.id,
    aspects: [],
    cards: requiredIdentitySet(identity, pool),
    poolVersion,
    source: { kind: "userBuilt", createdAt: now },
    updatedAt: now,
  };
}

/**
 * Stamps `deck.updatedAt` (W9, docs/phase4-screen-gaps.md §3 "Recently changed") — called at every point a deck is
 * actually persisted (the builder's Save, an import, a duplicate), never on every in-progress edit: `BuilderState`
 * holds a `Deck` the player is still shaping, and stamping it on every keystroke would make "recently changed" mean
 * "currently open in the builder" rather than "saved". `now` is supplied by the caller for the same testability
 * reason `newDeck` already takes it, rather than this module reading a clock.
 */
export function touch(deck: Deck, now: string): Deck {
  return { ...deck, updatedAt: now };
}

/** "Deck (copy)", "Deck (copy 2)", "Deck (copy 3)": the next copy's name, never "Deck (copy) (copy)". */
export function copyNameOf(name: string, existingNames: readonly string[] = []): string {
  const parsed = /^(.*?)\s*\(copy(?: (\d+))?\)\s*$/.exec(name);
  const base = parsed ? parsed[1]! : name;
  const taken = new Set(existingNames.map((existing) => existing.trim().toLowerCase()));
  // Copying a copy continues its count; copying the original takes the first free number.
  let n = parsed ? Number(parsed[2] ?? 1) + 1 : 1;
  for (;;) {
    const candidate = n === 1 ? `${base} (copy)` : `${base} (copy ${n})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
    n += 1;
  }
}

/**
 * "Duplicate" (W9): a new, independently-editable copy of `deck` — same identity, aspects and cards, a fresh id and
 * a name that says so. Always comes back `userBuilt`: duplicating a precon (never itself stored — `preconDecks`
 * derives it fresh every time) or an imported deck both produce a deck the player now owns and edits directly, not
 * a second copy still claiming to be that precon or that MarvelCDB import. `lineage` says which deck it came from,
 * so its record can carry on (issue #1827).
 */
export function duplicateDeck(deck: Deck, id: string, now: string, existingNames: readonly string[] = []): Deck {
  return {
    id: deckId(id),
    name: copyNameOf(deck.name, existingNames),
    identityCardId: deck.identityCardId,
    aspects: deck.aspects,
    cards: deck.cards,
    poolVersion: deck.poolVersion,
    source: { kind: "userBuilt", createdAt: now },
    updatedAt: now,
    ...(deck.identityPrinting !== undefined ? { identityPrinting: deck.identityPrinting } : {}),
    ...(deck.cameoAlly !== undefined ? { cameoAlly: deck.cameoAlly } : {}),
    lineage: lineageOfCopy(deck, Date.parse(now)),
  };
}

/** What a text search reads on a card besides its name: subtitle, traits, type ("event") and rules text. */
const searchWordsOf = (card: AnyCard): readonly string[] => [
  ...("subtitle" in card && card.subtitle ? [card.subtitle] : []),
  ...("traits" in card ? (card.traits as readonly string[]) : []),
  card.type.replace(/_/g, " "),
  ...("text" in card && card.text ? [rulesTextOf(card.text)] : []),
];

/** A card's current rules text, as plain words: "[thwart]" reads "thwart", "S.H.I.E.L.D._Agent" reads "S.H.I.E.L.D. Agent". */
function rulesTextOf(text: unknown): string {
  const current = typeof text === "string" ? text : ((text as { readonly current?: string } | null)?.current ?? "");
  return current.replace(/[[\]]/g, " ").replace(/_/g, " ");
}

/** The search's words: whitespace-separated, lowercased; a card must match every one of them. */
export function searchTermsOf(text: string | undefined): readonly string[] {
  return (text ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
}

// The shared fuzzy match (`queryScoreOf`): the name forgives a typo or a letter left out, as the search worker does.
const textMatch = (card: AnyCard, text: string): boolean =>
  queryScoreOf(text, { primary: [card.name], secondary: searchWordsOf(card) }) !== null;

const packCycles = new WeakMap<readonly PackInfo[], ReadonlyMap<string, string>>();

/**
 * The wave a card is filed under in the Wave filter: its pack's, as `packs` lists it. A custom pack's cards carry the
 * pack's own id as their `cycleId`, but the filter lists every custom pack under one "Custom packs" wave (#1387).
 */
function cycleOfCard(card: AnyCard, packs: readonly PackInfo[]): string {
  let byCode = packCycles.get(packs);
  if (!byCode) {
    byCode = new Map(packs.map((pack) => [pack.code, pack.cycleId]));
    packCycles.set(packs, byCode);
  }
  return byCode.get(card.setCode as string) ?? (card.cycleId as string);
}

const matchesFilter = (card: AnyCard, filter: PoolFilter, packs: readonly PackInfo[]): boolean => {
  if (filter.type && card.type !== filter.type) return false;
  if (filter.text && !textMatch(card, filter.text)) return false;
  if (filter.clauses?.length && !matchesClauses(card, filter.clauses, packs, filter.lang)) return false;
  if (typeof filter.cost === "number") {
    // An X, dash or star cost (stored as 0 with `specialCost`) is no number a chip names, as with the `o:` term.
    const cost = "specialCost" in card && card.specialCost ? Infinity : costOf(card);
    if (filter.cost >= QUICK_COST_MAX ? !(cost >= QUICK_COST_MAX && cost !== Infinity) : cost !== filter.cost)
      return false;
  }
  if (filter.resource && !((resourceIconsOf(card)[filter.resource] ?? 0) > 0)) return false;
  if (filter.trait && !("traits" in card && (card.traits as readonly Trait[]).includes(filter.trait))) return false;
  if ("cost" in card && typeof filter.maxCost === "number" && (card as { cost: number }).cost > filter.maxCost)
    return false;
  if (filter.packCodes?.length && !filter.packCodes.includes(card.setCode as string)) return false;
  if (filter.cycleIds?.length && !filter.cycleIds.includes(cycleOfCard(card, packs))) return false;
  if (filter.aspect) {
    const aspect = "aspect" in card ? (card as { aspect: string }).aspect : null;
    if (filter.aspect === "identity" ? !aspect?.startsWith("hero:") : aspect !== filter.aspect) return false;
  }
  if (filter.hideHero || filter.hideBasic) {
    const aspect = "aspect" in card ? (card as { aspect: string }).aspect : null;
    if (filter.hideHero && aspect?.startsWith("hero:")) return false;
    if (filter.hideBasic && aspect === "basic") return false;
  }
  if (filter.hideLocked && filter.lockedPackCodes?.includes(card.setCode as string)) {
    const aspect = "aspect" in card ? (card as { aspect: string }).aspect : null;
    if (!aspect?.startsWith("hero:")) return false;
  }
  return true;
};

/**
 * Cards a player could add to a deck for `identity`, narrowed further by `filter`: the engine's per-card reading of
 * the deck rules (`cardOfferedToDeck`, the same predicates `validateDeck` uses), so an identity's own off-aspect rule
 * (Cable's player side schemes, Gamora's events) and every "never a deck card" case (Linked, separate-deck, campaign
 * and scenario cards, other heroes' Team-Up) follow it with no client-side copy of the rule. `validateDeck` is still
 * what judges the deck that results.
 */
export function browsablePool(
  pool: CardPool,
  identity: HeroIdentityCard,
  chosenAspects: readonly CoreAspect[],
  filter: PoolFilter = {},
  sort: PoolSort | PoolSortKey = DEFAULT_POOL_SORT,
  packs: readonly PackInfo[] = [],
  held: ReadonlySet<string> = new Set(),
  relevance?: ReadonlyMap<string, number>,
  offer?: DeckCardOffer,
): readonly AnyCard[] {
  // `held` is the ids the deck already contains: they stay listed even when the deck's rules now refuse them, so each
  // can still be removed from the list (the legality line says why it is refused).
  return listedPool(
    pool,
    (card) =>
      held.has(card.id as string) ||
      (!hiddenNotReadyCard(card) && cardOfferedToDeck(card, identity, chosenAspects, offer).offered),
    filter,
    sort,
    packs,
    held,
    relevance,
  );
}

/**
 * What a search turns up that the deck cannot hold: player aspect cards of an aspect the deck did not choose (a Justice
 * deck's search for an Aggression card), so the card is never taken for missing. Listed after the legal matches, marked,
 * and not addable. The caller asks only while the search has text.
 */
export function outsideAspectMatches(
  pool: CardPool,
  identity: HeroIdentityCard,
  chosenAspects: readonly CoreAspect[],
  filter: PoolFilter,
  sort: PoolSort | PoolSortKey = DEFAULT_POOL_SORT,
  packs: readonly PackInfo[] = [],
  relevance?: ReadonlyMap<string, number>,
  offer?: DeckCardOffer,
): ReadonlyMap<AnyCard, CoreAspect> {
  const outside = new Map<string, CoreAspect>();
  const listed = listedPool(
    pool,
    (card) => {
      if (hiddenNotReadyCard(card)) return false;
      const aspect = aspectOutsideDeck(card, identity, chosenAspects, offer);
      if (aspect) outside.set(card.id as string, aspect);
      return aspect !== null;
    },
    filter,
    sort,
    packs,
    new Set(),
    relevance,
  );
  return new Map(listed.map((card) => [card, outside.get(card.id as string)!]));
}

/** The pool narrowed to what `keep` lets in and `filter` matches, one row per reprint, sorted. */
function listedPool(
  pool: CardPool,
  keep: (card: AnyCard) => boolean,
  filter: PoolFilter,
  sort: PoolSort | PoolSortKey,
  packs: readonly PackInfo[],
  held: ReadonlySet<string>,
  relevance: ReadonlyMap<string, number> | undefined,
): readonly AnyCard[] {
  // A search's `field:value` terms filter exactly; only its other words are text to match (`pool-query.ts`).
  if (filter.text) {
    const query = parsePoolQuery(filter.text);
    filter = { ...filter, text: query.text, clauses: [...(filter.clauses ?? []), ...query.clauses] };
  }
  // A card the deck already holds stays listed under "My packs" (issue #1302), so it can still be removed.
  const heldFilter: PoolFilter = filter.hideLocked ? { ...filter, hideLocked: false } : filter;
  const filtered = cardsOf(pool)
    .filter(keep)
    .filter((card) => matchesFilter(card, held.has(card.id as string) ? heldFilter : filter, packs));

  // Wave 1 reprints the same basic/aspect card (by title) across several packs
  // under a different card id each time — Energy, For Justice!, and so on —
  // and the RRG's 3-copy limit is by *title*, not by printing (`validateDeck`
  // already reads it that way). Listing every printing separately showed
  // "Energy" seven times over, once per pack that happened to reprint it,
  // which reads as seven different cards rather than one. One row per
  // reprint: the first printing found — `pool` is Core-first,
  // then wave 1 in pack order (`content/pool.ts`), so a Core reprint's own
  // id wins when one exists, matching what a player already has in an
  // existing Core deck. `addCard`/`removeCard` then always add against that
  // one id, so a deck never splits a reprint across two ids.
  // A reprint matches on title, subtitle, type, aspect and cost: the same name
  // alone is not the same card (issue #598, the seven Spider-Man allies). This
  // only folds rows: two rows of one title are still copies (RRG 1.8 "Copy",
  // p. 13), and `validateDeck` judges them.
  const seen = new Map<string, AnyCard>();
  for (const card of filtered) {
    const key = reprintKeyOf(card);
    // A printing the deck holds wins over an earlier one, so the row's "-" removes what is actually in the deck.
    const have = seen.get(key);
    if (!have || (held.has(card.id as string) && !held.has(have.id as string))) seen.set(key, card);
  }
  return sortPool([...seen.values()], sort, packs, relevance ?? nameMatchRelevance([...seen.values()], filter.text));
}

/** The subtitle `fitText` dropped from a pool title drawn as `shownTitle`, for the line below; null when it still shows. */
export function subtitleCutFrom(card: AnyCard, shownTitle: string): string | null {
  return "subtitle" in card && card.subtitle && !shownTitle.includes(card.subtitle) ? card.subtitle : null;
}

/**
 * The legal list followed by the other aspects' matches, one row per card: an outside match whose id, or whose reprint (same
 * title, type, aspect and cost), is already in `legal` is not appended again. `browsablePool` keeps a card the deck holds
 * even after a change of aspect made it illegal, so the same card can come up in both lists; it stays once, as the legal
 * list's (the held printing, whose "-" removes what is in the deck), and is marked as outside so adding more is refused.
 */
export function foldOutsideAspects(
  legal: readonly AnyCard[],
  outside: readonly (readonly [AnyCard, CoreAspect])[],
): { readonly cards: readonly AnyCard[]; readonly aspects: ReadonlyMap<string, CoreAspect> } {
  const byKey = new Map(legal.map((card) => [reprintKeyOf(card), card]));
  const ids = new Set(legal.map((card) => card.id as string));
  const aspects = new Map<string, CoreAspect>();
  const extra: AnyCard[] = [];
  for (const [card, aspect] of outside) {
    const id = card.id as string;
    const twin = ids.has(id) ? legal.find((c) => c.id === card.id) : byKey.get(reprintKeyOf(card));
    if (twin) {
      aspects.set(twin.id as string, aspect);
      continue;
    }
    if (aspects.has(id)) continue;
    ids.add(id);
    byKey.set(reprintKeyOf(card), card);
    aspects.set(id, aspect);
    extra.push(card);
  }
  return { cards: extra.length === 0 ? legal : [...legal, ...extra], aspects };
}

/** Printings of one card share this: the title and subtitle, and what would make a player choose between them. */
function reprintKeyOf(card: AnyCard): string {
  const aspect = "aspect" in card ? card.aspect : null;
  return [uniqueLabel(card), card.type, aspect, costOf(card)].join("|");
}

/** With no ranked search to go by, a text search's relevance is whether a card's name matches every word (1) or not (0). */
function nameMatchRelevance(cards: readonly AnyCard[], text: string | undefined): ReadonlyMap<string, number> {
  const terms = searchTermsOf(text);
  if (terms.length === 0) return new Map();
  const nameMatches = (card: AnyCard): boolean => queryScoreOf(text ?? "", { primary: [card.name] }) !== null;
  return new Map(cards.map((card) => [card.id as string, nameMatches(card) ? 1 : 0]));
}

const costOf = (card: AnyCard): number => ("cost" in card && typeof card.cost === "number" ? card.cost : Infinity);

/** A hero's own cards ("hero:<id>") first, then the four aspects, then pool, then basic (`view/aspect-order.ts`). */
const aspectRank = (card: AnyCard): number =>
  aspectRankOf("aspect" in card && typeof card.aspect === "string" ? card.aspect : null);

/** The type as the pool shows it ("aliado" in Spanish), so Type sorts in the order a player reads. */
const typeLabelOf = (card: AnyCard, lang: CardLanguage): string => typeWordOf(card.type, lang);

/** `a - b`, but 0 when they are equal: two costless cards (Infinity each) tie rather than compare NaN. */
const byNumber = (a: number, b: number): number => (a === b ? 0 : a - b);

/** How two cards compare on one key, 0 for a tie. */
function compareBy(
  key: PoolSortKey,
  packOrder: ReadonlyMap<string, number>,
  relevance: ReadonlyMap<string, number>,
  lang: CardLanguage,
): (a: AnyCard, b: AnyCard) => number {
  switch (key) {
    case "match":
      return (a, b) => (relevance.get(b.id as string) ?? 0) - (relevance.get(a.id as string) ?? 0);
    case "name":
      return (a, b) => uniqueLabel(a).localeCompare(uniqueLabel(b));
    case "cost":
      return (a, b) => byNumber(costOf(a), costOf(b));
    case "type":
      return (a, b) => typeLabelOf(a, lang).localeCompare(typeLabelOf(b, lang), lang);
    case "aspect":
      return (a, b) => byNumber(aspectRank(a), aspectRank(b));
    case "pack": {
      const rank = (card: AnyCard): number => packOrder.get(card.setCode as string) ?? Infinity;
      return (a, b) =>
        byNumber(rank(a), rank(b)) ||
        (a.setCode as string).localeCompare(b.setCode as string) ||
        a.collectorNumber.localeCompare(b.collectorNumber, undefined, { numeric: true });
    }
  }
}

/**
 * `cards` in `sort` order: the primary key, then the secondary, always ending ties by name. `cost` puts a card with no
 * printed cost last; `type` is alphabetical by type; `aspect` is the hero's own cards, then aggression, justice,
 * leadership, protection, pool and basic; `pack` is release order (`packs`' own order; a pack it doesn't list sorts
 * after every listed one), then collector number compared numerically ("2" before "10", "12a" after "12"); `match` is
 * `relevance` by card id, highest first. A bare key is that key alone.
 */
export function sortPool(
  cards: readonly AnyCard[],
  sort: PoolSort | PoolSortKey,
  packs: readonly PackInfo[],
  relevance: ReadonlyMap<string, number> = new Map(),
): readonly AnyCard[] {
  const { primary, secondary, typeLang } =
    typeof sort === "string" ? { primary: sort, secondary: null, typeLang: undefined } : sort;
  const lang = typeLang ?? artLanguageNow();
  const packOrder = new Map(packs.map((p, i) => [p.code, i]));
  // Name and Match leave almost no tie, so the builder offers no Then under them (`thenChoicesFor`): none is applied.
  const second = secondary && secondary !== primary && primary !== "name" && primary !== "match" ? secondary : null;
  const keys = [primary, ...(second ? [second] : []), "name" as const];
  const comparers = keys.map((key) => compareBy(key, packOrder, relevance, lang));
  return cards.slice().sort((a, b) => {
    for (const compare of comparers) {
      const order = compare(a, b);
      if (order !== 0) return order;
    }
    return 0;
  });
}

/**
 * The cycles and packs the filter steppers can land on: only those with at least one browsable card under the
 * *other* filters (so stepping never lands on an empty list), packs narrowed to the chosen cycle, both in release order.
 */
export function packFilterChoices(
  pool: CardPool,
  identity: HeroIdentityCard,
  chosenAspects: readonly CoreAspect[],
  filter: PoolFilter,
  packs: readonly PackInfo[],
  offer?: DeckCardOffer,
): { readonly cycles: readonly FilterChoice[]; readonly packs: readonly FilterChoice[] } {
  const { packCodes: _p, cycleIds: _c, ...rest } = filter;
  const present = new Set(
    browsablePool(pool, identity, chosenAspects, rest, DEFAULT_POOL_SORT, packs, undefined, undefined, offer).map(
      (c) => c.setCode as string,
    ),
  );
  const have = packs.filter((p) => present.has(p.code));
  const cycles: FilterChoice[] = [];
  for (const p of have) if (!cycles.some((c) => c.id === p.cycleId)) cycles.push({ id: p.cycleId, name: p.cycleName });
  return {
    cycles,
    packs: have
      .filter((p) => !filter.cycleIds?.length || filter.cycleIds.includes(p.cycleId))
      .map((p) => ({ id: p.code, name: p.name, group: p.cycleName })),
  };
}

/** What a pool row's few words say about why a card is listed, or null when it is an ordinary choice. */
export function poolRowNote(
  card: AnyCard,
  identity: HeroIdentityCard,
  chosenAspects: readonly CoreAspect[],
  offer?: DeckCardOffer,
): string | null {
  const offered = cardOfferedToDeck(card, identity, chosenAspects, offer);
  if (!offered.offered) return "not allowed in this deck";
  if (offered.via === "allowance") {
    const allowance = identity.deckbuilding?.offAspectAllowance;
    if (allowance?.maxCardsPerAspect !== undefined)
      return `${identity.name}: up to ${allowance.maxCardsPerAspect} from each other aspect`;
    const bySlot = allowance?.anyTrait === undefined;
    return `${identity.name}: ${bySlot ? "any aspect" : "other aspect"}`;
  }
  if (offered.via === "package") return `${identity.name}: other aspect`;
  return null;
}

/** A card type as a word in `lang` ("ally" / "aliado"), lower case as the pool's type lines write it. */
export function typeWordOf(type: string, lang: CardLanguage): string {
  const key =
    type === "ally" || type === "event" || type === "upgrade" || type === "support" || type === "resource"
      ? (`cardType.${type}` as const)
      : type === "player_side_scheme"
        ? ("cardType.sideScheme" as const)
        : null;
  return key ? t(key, undefined, lang).toLocaleLowerCase(lang) : type.replace(/_/g, " ");
}

/** "event · cost 3", or "event · 3 per player" for a per player cost, in the card language ("evento · coste 3"). */
export function poolTypeLine(card: AnyCard, lang: CardLanguage = artLanguageNow()): string {
  const type = typeWordOf(card.type, lang);
  const perPlayer = perPlayerCostOf(null, card);
  if (perPlayer) return t("deckBuilder.typeLinePerPlayer", { type, rate: perPlayer.rate }, lang);
  const cost = "cost" in card && typeof card.cost === "number" ? String(card.cost) : "—";
  return t("deckBuilder.typeLineCost", { type, cost }, lang);
}

/** Steps `current` through [null (= all), ...choices] by `dir`, wrapping; an unknown `current` counts as all. */
export function stepChoice(
  choices: readonly FilterChoice[],
  current: string | null | undefined,
  dir: 1 | -1,
): string | null {
  const ids: (string | null)[] = [null, ...choices.map((c) => c.id)];
  const at = Math.max(0, ids.indexOf(current ?? null));
  return ids[(at + dir + ids.length) % ids.length] ?? null;
}

/**
 * The traits the quick Trait stepper can land on: every trait some browsable card has under the *other* filters (so
 * stepping never lands on an empty list), alphabetical.
 */
export function traitFilterChoices(
  pool: CardPool,
  identity: HeroIdentityCard,
  chosenAspects: readonly CoreAspect[],
  filter: PoolFilter,
  packs: readonly PackInfo[],
  offer?: DeckCardOffer,
): readonly FilterChoice[] {
  const { trait: _t, ...rest } = filter;
  const traits = new Set<string>();
  for (const card of browsablePool(
    pool,
    identity,
    chosenAspects,
    rest,
    DEFAULT_POOL_SORT,
    packs,
    undefined,
    undefined,
    offer,
  ))
    if ("traits" in card) for (const trait of card.traits as readonly string[]) traits.add(trait);
  return [...traits].sort((a, b) => a.localeCompare(b)).map((trait) => ({ id: trait, name: traitLabelOf(trait) }));
}

/** A trait as a player reads it: "S.H.I.E.L.D._Agent" is "S.H.I.E.L.D. Agent". */
export const traitLabelOf = (trait: string): string => trait.replace(/_/g, " ");

/**
 * `filter` with new waves. Empty `cycleIds` is every wave. Picked packs are kept even when no chosen wave holds them
 * (PR #980 review): the two narrow together, so the pool may come up empty, but nothing the player picked is dropped
 * behind their back, and the pack picker still lists those packs ticked so they can be unticked.
 */
export function withCycles(filter: PoolFilter, cycleIds: readonly string[]): PoolFilter {
  return { ...filter, cycleIds: cycleIds.length ? cycleIds : null };
}

/** The one pack or wave a ◂ ▸ stepper steps from: the single one chosen, else none (= all). */
export const singleChoiceOf = (ids: readonly string[] | null | undefined): string | null =>
  ids?.length === 1 ? ids[0]! : null;

/**
 * The pack or wave button's words (issue #977): `all` with nothing chosen, the name of a single choice, else
 * `several` (given the count). A choice the pool no longer lists still counts, so an empty pool says why.
 */
export function pickSummaryOf(
  chosen: readonly string[] | null | undefined,
  names: ReadonlyMap<string, string>,
  all: string,
  several: (count: number) => string,
): string {
  if (!chosen?.length) return all;
  if (chosen.length === 1) return names.get(chosen[0]!) ?? chosen[0]!;
  return several(chosen.length);
}

/** `chosen` with `id` switched: added at the end when off, removed when on. */
export function togglePick(chosen: readonly string[] | null | undefined, id: string): readonly string[] {
  const now = chosen ?? [];
  return now.includes(id) ? now.filter((other) => other !== id) : [...now, id];
}

function withQuantity(cards: readonly DeckCardEntry[], cardId: CardId, delta: number): readonly DeckCardEntry[] {
  const existing = cards.find((c) => c.cardId === cardId);
  const next = Math.max(0, (existing?.quantity ?? 0) + delta);
  const withoutIt = cards.filter((c) => c.cardId !== cardId);
  return next > 0 ? [...withoutIt, { cardId, quantity: next }] : withoutIt;
}

/** Adds one copy of `cardId` to the deck (a fresh line at quantity 1 if it isn't in the deck yet). */
export function addCard(deck: Deck, cardId: CardId): Deck {
  return { ...deck, cards: withQuantity(deck.cards, cardId, 1) };
}

/** Removes one copy; the line disappears once its quantity reaches 0. */
export function removeCard(deck: Deck, cardId: CardId): Deck {
  return { ...deck, cards: withQuantity(deck.cards, cardId, -1) };
}

export function setAspects(deck: Deck, aspects: readonly CoreAspect[]): Deck {
  return { ...deck, aspects };
}

/**
 * The aspects a new deck for `identity` starts on when it is opened with some already chosen (the Tinkerer's roll, #1558):
 * only choosable ones, each once, at most as many as the identity chooses.
 */
export function presetAspectsFor(identity: HeroIdentityCard, aspects: readonly string[]): readonly CoreAspect[] {
  const chosen: CoreAspect[] = [];
  for (const aspect of aspects)
    if (SELECTABLE_ASPECTS.includes(aspect as CoreAspect) && !chosen.includes(aspect as CoreAspect))
      chosen.push(aspect as CoreAspect);
  return chosen.slice(0, aspectCountFor(identity));
}

/**
 * The deck with identity printing `printing` (issue #1186; null: the main printing, which omits the field). The same deck
 * back when it already uses it.
 */
export function setIdentityPrinting(deck: Deck, printing: CardId | null): Deck {
  if ((deck.identityPrinting ?? null) === printing) return deck;
  const { identityPrinting: _old, ...rest } = deck;
  return printing === null ? rest : { ...rest, identityPrinting: printing };
}

export function setName(deck: Deck, name: string): Deck {
  return { ...deck, name };
}

/** Live legality, exactly as the Decks screen and `createGame` see it — never a client-side approximation. */
export function legalityOf(deck: Deck, pool: CardPool, lifts?: DeckLiftSettings): DeckValidation {
  return validateDeck(deck, pool, lifts ? { lifts } : undefined);
}

/**
 * "Clear" (W1, docs/phase4-screen-gaps.md §3): drops every added card, back to just the identity's own signature
 * set — the same starting point `newDeck` gives a brand new deck. Keeps everything else about the deck (id, name,
 * chosen aspects, source) untouched; only `cards` resets, so a player who cleared by mistake hasn't also lost their
 * aspect pick or had the deck treated as a different one.
 */
export function resetToIdentitySet(deck: Deck, identity: HeroIdentityCard, pool: CardPool): Deck {
  return { ...deck, cards: requiredIdentitySet(identity, pool) };
}

/**
 * "Preconstructed" (W1): resets `aspects` and `cards` to this identity's own precon, when one exists in `starterDecks`
 * — null otherwise (an identity with no published precon, so the button has nothing to reset to and a caller should
 * disable it with that reason rather than call this). Keeps the deck's own id/name/source: this replaces what the
 * deck holds, it doesn't hand back a different deck.
 */
export function resetToPrecon(
  deck: Deck,
  identity: HeroIdentityCard,
  starterDecks: readonly StarterDeck[],
): Deck | null {
  const starter = starterDecks.find((s) => (s.identityCardId as string) === (identity.id as string));
  if (!starter) return null;
  return {
    ...deck,
    aspects: [...starter.aspects],
    cards: starter.cards.map(({ cardId: id, quantity }) => ({ cardId: id, quantity })),
  };
}

/** Every published precon for `identity`, in `starterDecks` order: Captain Marvel has two (Leadership, Aggression). */
export function preconsFor(identity: HeroIdentityCard, starterDecks: readonly StarterDeck[]): readonly StarterDeck[] {
  return starterDecks.filter((s) => (s.identityCardId as string) === (identity.id as string));
}

/**
 * New deck's "Start from" step: `starter` null is an empty deck (the identity's own signature set, `newDeck`), else
 * the player's own copy of that precon — its aspects and cards under a fresh id and the precon's name, `userBuilt`,
 * so saving it never touches the precon (issue #217).
 */
export function startingDeckOf(
  identity: HeroIdentityCard,
  starter: StarterDeck | null,
  pool: CardPool,
  id: string,
  poolVersion: string,
  now: string,
): Deck {
  const deck = newDeck(identity, pool, id, poolVersion, now);
  if (!starter) return deck;
  return {
    ...deck,
    name: copyNameOf(starter.name),
    aspects: [...starter.aspects],
    cards: starter.cards.map(({ cardId, quantity }) => ({ cardId, quantity })),
    lineage: lineageOfCopy(deckFromStarterDeck(starter, poolVersion), Date.parse(now)),
  };
}

/**
 * What the builder edits when it is handed `deck` (issue #217). A precon is never edited in place: it is derived
 * fresh from its `StarterDeck` every load, keyed and seated by its starter id, so a saved "edit" kept the precon's id
 * and source, and seats, Decks and the seat list all went on reading the published list under it. The builder
 * instead edits the player's own copy (`duplicateDeck`: a fresh id, `userBuilt`, "(copy)" in its name). Any other
 * deck is edited as it is.
 */
export function editableDeckOf(deck: Deck, id: string, now: string): Deck {
  return deck.source.kind === "precon" ? duplicateDeck(deck, id, now) : deck;
}

/** Two card lists hold the same cards, whatever their order. */
function sameCards(a: readonly DeckCardEntry[], b: readonly DeckCardEntry[]): boolean {
  const count = (cards: readonly DeckCardEntry[]): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const { cardId, quantity } of cards)
      counts.set(cardId as string, (counts.get(cardId as string) ?? 0) + quantity);
    return counts;
  };
  const left = count(a);
  const right = count(b);
  return left.size === right.size && [...left].every(([cardId, quantity]) => right.get(cardId) === quantity);
}

/** True when the deck the builder holds differs from `saved` in anything a Save would write and a screen shows: name, aspects, cards, and Cameo's planned ally while it holds Cameo. */
export function hasUnsavedChanges(deck: Deck, saved: Deck | null): boolean {
  if (!saved) return true;
  return (
    deck.name !== saved.name ||
    (deckHoldsCameo(deck) && deck.cameoAlly !== saved.cameoAlly) ||
    deck.lineage?.keep !== saved.lineage?.keep ||
    // An answer the player gave holds past later changes, so giving one is a change even where `keep` stays the same.
    deck.lineage?.chosen !== saved.lineage?.chosen ||
    deck.aspects.length !== saved.aspects.length ||
    deck.aspects.some((aspect, at) => saved.aspects[at] !== aspect) ||
    !sameCards(deck.cards, saved.cards)
  );
}

/**
 * Repairs a deck stored by the builder before issue #217's fix: a precon "edit" saved under the precon's own id and
 * `precon` source. One identical to its precon (same name, aspects and cards) was never really edited and is dropped
 * (`null`); any other becomes the player's own deck under `id`, `userBuilt`, keeping the cards it was saved with
 * (seats read the published precon instead, so those edits were never played). A deck with any other source comes
 * back unchanged.
 */
export function repairedStoredDeck(deck: Deck, precon: Deck | null, id: string, now: string): Deck | null {
  if (deck.source.kind !== "precon") return deck;
  if (precon && !hasUnsavedChanges(deck, precon)) return null;
  const createdAt = deck.updatedAt ?? now;
  return {
    ...deck,
    id: deckId(id),
    name: precon && deck.name === precon.name ? copyNameOf(deck.name) : deck.name,
    source: { kind: "userBuilt", createdAt },
    updatedAt: createdAt,
  };
}

/** The aspects selectable in the picker, in a stable order. */
export const SELECTABLE_ASPECTS: readonly CoreAspect[] = CHOOSABLE_ASPECTS;

/**
 * The deck-building rule settings (issue #531, Settings › Gameplay). The builder lets a player go past the deck rules
 * by default (extra copies of a signature card, a fourth copy): `validateDeck` still says what is illegal. These make
 * it refuse the step instead, for a player who wants the standard rules.
 *
 * `signature`: "free" lets the identity's own set be changed like any card; "standard" keeps each of its cards at its
 * set count; "hidden" does that and also leaves the set out of the pool list (it stays in the deck).
 */
export interface DeckBuildingRules {
  readonly signature: "free" | "standard" | "hidden";
  /** Refuse an add that would break a copy limit (3 by title, a card's own "Max 1 per deck", a hero's own rule). */
  readonly copyLimits: boolean;
}

export const FREE_DECK_BUILDING: DeckBuildingRules = { signature: "free", copyLimits: false };

/**
 * Why `rules` refuse adding (`+1`) or removing (`-1`) one copy of a card, or null when they allow it: a function built
 * once per deck, since a draw asks it for every visible + and −. The identity set is read once; a copy-limit verdict
 * runs `validateDeck` once per card asked about, then is kept.
 */
export function deckRuleRefusals(
  deck: Deck,
  identity: HeroIdentityCard,
  pool: CardPool,
  rules: DeckBuildingRules,
  lifts?: DeckLiftSettings,
): (cardId: CardId, step: 1 | -1) => string | null {
  const context = lifts ? { lifts } : undefined;
  const setCounts =
    rules.signature === "free"
      ? new Map<CardId, number>()
      : new Map(requiredIdentitySet(identity, pool).map((line) => [line.cardId, line.quantity]));
  const held = (cardId: CardId): number => deck.cards.find((line) => line.cardId === cardId)?.quantity ?? 0;
  const limitBroken = (validation: DeckValidation, cardId: CardId): readonly string[] =>
    validation.ok
      ? []
      : validation.problems
          .filter((p) => (p.code === "copy_limit" || p.code === "unique_match") && p.cardIds.includes(cardId))
          .map((p) => p.message);
  let before: DeckValidation | null = null;
  const addRefusals = new Map<CardId, string | null>();
  return (cardId, step) => {
    const setCount = setCounts.get(cardId);
    // A signature card may only move toward its set's count, so a deck changed under Free can still be put back.
    if (setCount !== undefined && (step === 1 ? held(cardId) >= setCount : held(cardId) <= setCount))
      return "Signature cards stay at their set's count (Settings › Gameplay › Signature cards).";
    if (step === -1 || !rules.copyLimits) return null;
    if (!addRefusals.has(cardId)) {
      before ??= validateDeck(deck, pool, context);
      const was = limitBroken(before, cardId);
      const fresh = limitBroken(validateDeck(addCard(deck, cardId), pool, context), cardId).find(
        (m) => !was.includes(m),
      );
      addRefusals.set(cardId, fresh ?? null);
    }
    return addRefusals.get(cardId) ?? null;
  };
}

/** One step's refusal (`deckRuleRefusals` for a single question). */
export function deckRuleRefusal(
  deck: Deck,
  identity: HeroIdentityCard,
  pool: CardPool,
  cardId: CardId,
  step: 1 | -1,
  rules: DeckBuildingRules,
  lifts?: DeckLiftSettings,
): string | null {
  return deckRuleRefusals(deck, identity, pool, rules, lifts)(cardId, step);
}
