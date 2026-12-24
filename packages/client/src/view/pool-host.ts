/**
 * The card-pool worker's brain (issue #1091): the pure half the worker (`workers/deck-search.worker.ts`) and the
 * synchronous fallback on the main thread (Vitest, a browser that refuses a worker) share. It answers each
 * `PoolOps` request from a pool and the blobs it has been given, calling the same functions the screens called
 * directly before (`browsablePool`, `validateDeck`, `fromYourGamesOf`), so a list is the same list wherever it is
 * worked out. Importing this evaluates the whole card pool, so the worker loads it only when the first request arrives.
 */
import type { AnyCard, CardId, CoreAspect, Deck, HeroIdentityCard } from "@mc/content";
import { requiredIdentitySet, validateDeck, type DeckCardOffer, type EngineDeps } from "@mc/engine";
import { packsClashingWithRun, poolWithRunPacks } from "../campaign/run-packs.js";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION, poolViewWithPacks } from "../content/pool.js";
import {
  browsablePool,
  deckRuleRefusals,
  foldOutsideAspects,
  legalityOf,
  outsideAspectMatches,
  packFilterChoices,
  traitFilterChoices,
  type DeckBuildingRules,
} from "./deck-builder-model.js";
import { againstVillainOf, fromYourGamesOf, type DeckInsights } from "./deck-insights.js";
import { verdictOf } from "./deck-list-model.js";
import { deckStatsOf } from "./deck-stats.js";
import { nameIndexDataOf } from "./named-cards-index.js";
import { POOL_STATS_NAMES } from "./player-stats-names.js";
import type {
  PoolOffer,
  BlobName,
  BlobRef,
  BuilderAnswer,
  BuilderArgs,
  CampaignArgs,
  ChoicesAnswer,
  ChoicesArgs,
  DecksPoolAnswer,
  DecksPoolArgs,
  GamesAnswer,
  GamesArgs,
  PoolAnswer,
  PoolArgs,
  PoolOpName,
  PoolSpec,
  RefusalsAnswer,
  DeckStateAnswer,
  DeckStateArgs,
  RefusalsArgs,
  VerdictsArgs,
} from "./pool-protocol.js";
import type { DeckVerdict } from "./deck-list-model.js";
import type { DeckValidation } from "@mc/engine";

/** Where a host reads its cards: the worker derives them from a `PoolSpec`; the fallback reads the screen's own pool. */
export interface PoolSource {
  cards(): readonly AnyCard[];
  /** The engine deps for the loaded packs, which a verdict's "unscripted cards" reads. */
  deps(): EngineDeps;
  /** The deck builder availability and campaign the questions are asked under; none when absent. */
  offer?(): PoolOffer | undefined;
}

/** The pool a spec describes, built from the base game here in the worker. Cached by `spec.key`. */
export function sourceOfSpec(): { set(spec: PoolSpec): void; source: PoolSource } {
  let current: PoolSpec | null = null;
  let built: { key: string; cards: readonly AnyCard[]; deps: EngineDeps } | null = null;
  const build = (): { cards: readonly AnyCard[]; deps: EngineDeps } => {
    if (!current) return { cards: POOL_CARDS, deps: POOL_DEPS };
    const poolKey = current.poolKey ?? current.key;
    if (built?.key === poolKey) return built;
    let cards: readonly AnyCard[] = POOL_CARDS;
    let deps = POOL_DEPS;
    try {
      const view = poolViewWithPacks(current.loaded, false);
      cards = view.cards;
      deps = view.deps;
    } catch {
      // A pack that collides with the base game: the base pool only, as `currentPool` does.
    }
    if (current.run) cards = poolWithRunPacks(cards, current.run, packsClashingWithRun(current.loaded, current.run));
    built = { key: poolKey, cards, deps };
    return built;
  };
  return {
    set: (spec) => {
      current = spec;
    },
    source: { cards: () => build().cards, deps: () => build().deps, offer: () => current?.offer },
  };
}

/** What an op reads. */
interface Ctx {
  readonly cards: readonly AnyCard[];
  readonly byId: ReadonlyMap<string, AnyCard>;
  readonly deps: EngineDeps;
  readonly offer: PoolOffer | undefined;
  identity(id: string): HeroIdentityCard;
  ranking(ref: BlobRef): ReadonlyMap<string, number> | undefined;
  insights(name: "insights" | "againstInsights", ref: BlobRef): DeckInsights | null;
}

const BY_ID = new WeakMap<readonly AnyCard[], ReadonlyMap<string, AnyCard>>();
const byIdOf = (cards: readonly AnyCard[]): ReadonlyMap<string, AnyCard> => {
  let map = BY_ID.get(cards);
  if (!map) BY_ID.set(cards, (map = new Map(cards.map((card) => [card.id as string, card] as const))));
  return map;
};

/** The engine's per-card offer for this question (issue #1443 §1); undefined when there is none. */
const cardOffer = (ctx: Ctx): DeckCardOffer | undefined =>
  ctx.offer && (ctx.offer.lifts?.on || ctx.offer.campaignId !== undefined)
    ? {
        ...(ctx.offer.lifts?.on ? { lifts: ctx.offer.lifts.on } : {}),
        ...(ctx.offer.campaignId !== undefined ? { campaignId: ctx.offer.campaignId } : {}),
      }
    : undefined;

const count = (deck: Deck, cardId: string): number =>
  deck.cards.find((line) => (line.cardId as string) === cardId)?.quantity ?? 0;

/** `BuilderState.browsable`'s old body: the cards the pool lists for this state of the builder, and what the deck's verdict is. */
function builder(ctx: Ctx, a: BuilderArgs): BuilderAnswer {
  const identity = ctx.identity(a.identityId);
  const { deck } = a;
  const held = new Set(a.held);
  const ranking = ctx.ranking(a.ranking);
  const listed = browsablePool(
    ctx.cards,
    identity,
    deck.aspects,
    a.filter,
    a.sort,
    a.packs,
    held,
    ranking,
    cardOffer(ctx),
  );
  // The search answers the text: only its matches stay, in the chosen sort.
  const searched = ranking ? listed.filter((card) => ranking.has(card.id as string)) : listed;
  // "Hidden" signature cards stay in the deck but leave the pool list, except one the deck holds fewer of than its set's count.
  const hidden = a.hideSignature
    ? new Set(
        requiredIdentitySet(identity, ctx.cards)
          .filter((line) => count(deck, line.cardId as string) >= line.quantity)
          .map((line) => line.cardId as string),
      )
    : null;
  const legal = hidden ? searched.filter((card) => !hidden.has(card.id as string)) : searched;
  let cards = legal;
  let outside = new Map<string, CoreAspect>();
  if (a.searched) {
    const found = [
      ...outsideAspectMatches(ctx.cards, identity, deck.aspects, a.filter, a.sort, a.packs, ranking, cardOffer(ctx)),
    ].filter(([card]) => !ranking || ranking.has(card.id as string));
    if (found.length > 0) {
      const folded = foldOutsideAspects(legal, found);
      outside = new Map(folded.aspects);
      cards = folded.cards;
    }
  }
  const removed = a.removed ? new Set(a.removed) : null;
  const prohibited = a.prohibited ? new Set(a.prohibited) : null;
  if (removed || prohibited)
    cards = cards.filter((card) => {
      const id = card.id as string;
      if (count(deck, id) > 0) return true;
      return !removed?.has(id) && !prohibited?.has(id);
    });
  return { ids: cards.map((card) => card.id as string), outside: [...outside] };
}

function deckState(ctx: Ctx, a: DeckStateArgs): DeckStateAnswer {
  return { validation: legalityOf(a.deck, ctx.cards, ctx.offer?.lifts), stats: deckStatsOf(a.deck, ctx.cards) };
}

/** The refusal functions built for a deck, kept while the same deck and rules are asked about. */
const REFUSAL_CACHES = new WeakMap<
  readonly AnyCard[],
  { key: string; fn: (cardId: CardId, step: 1 | -1) => string | null }
>();

function refusals(ctx: Ctx, a: RefusalsArgs): RefusalsAnswer {
  const key = JSON.stringify([a.identityId, a.deck.cards, a.deck.aspects, a.rules, ctx.offer?.lifts]);
  let cached = REFUSAL_CACHES.get(ctx.cards);
  if (cached?.key !== key) {
    cached = {
      key,
      fn: deckRuleRefusals(
        a.deck,
        ctx.identity(a.identityId),
        ctx.cards,
        a.rules as DeckBuildingRules,
        ctx.offer?.lifts,
      ),
    };
    REFUSAL_CACHES.set(ctx.cards, cached);
  }
  const fn = cached.fn;
  const out: Record<string, readonly [string | null, string | null]> = {};
  for (const id of a.ids) out[id] = [fn(id as CardId, 1), fn(id as CardId, -1)];
  return out;
}

function choices(ctx: Ctx, a: ChoicesArgs): ChoicesAnswer {
  const identity = ctx.identity(a.identityId);
  const { packs, cycles } = packFilterChoices(ctx.cards, identity, a.aspects, a.filter, a.packs, cardOffer(ctx));
  return {
    traits: traitFilterChoices(ctx.cards, identity, a.aspects, a.filter, a.packs, cardOffer(ctx)),
    packs,
    cycles,
  };
}

/** `decks-pool-model`'s `poolCardsOf`: the selected deck's browsable pool, searched and sorted. */
function decksPool(ctx: Ctx, a: DecksPoolArgs): DecksPoolAnswer {
  const browsable = browsablePool(
    ctx.cards,
    ctx.identity(a.identityId),
    a.deck.aspects,
    a.filter,
    undefined,
    a.packs,
    undefined,
    undefined,
    cardOffer(ctx),
  );
  const inDeck = new Set(a.deck.cards.map((entry) => entry.cardId as string));
  const inScope = a.deckListOnly ? browsable.filter((card) => inDeck.has(card.id as string)) : browsable;
  const ranking = ctx.ranking(a.ranking);
  const found = ranking ? inScope.filter((card) => ranking.has(card.id as string)) : inScope;
  const pool = ranking
    ? [...found].sort((x, y) => (ranking.get(y.id as string) ?? 0) - (ranking.get(x.id as string) ?? 0))
    : found;
  const costOf = (card: AnyCard): number =>
    "cost" in card ? (card as unknown as { cost: number }).cost : Number.POSITIVE_INFINITY;
  const sorted = a.byCost ? [...pool].sort((x, y) => costOf(x) - costOf(y) || x.name.localeCompare(y.name)) : pool;
  return { ids: sorted.map((card) => card.id as string) };
}

function games(ctx: Ctx, a: GamesArgs): GamesAnswer {
  const insights = ctx.insights("insights", a.insights);
  const held = a.deck.cards.map((line) => line.cardId as string);
  const identityCardId = a.deck.identityCardId as string;
  const blank = { headline: null, insight: null, cut: [], tryCards: [], keep: [], note: null };
  const view = insights
    ? fromYourGamesOf(insights, identityCardId, held, a.deck.aspects, POOL_STATS_NAMES)
    : { ...blank, note: null };
  const source = a.against ? (a.against.own ? insights : ctx.insights("againstInsights", a.againstInsights)) : null;
  const against =
    a.against && source
      ? againstVillainOf(source, a.against.villain, identityCardId, held, a.deck.aspects, POOL_STATS_NAMES)
      : null;
  const listed = a.listed
    ? browsablePool(
        ctx.cards,
        ctx.identity(a.identityId),
        a.deck.aspects,
        {},
        undefined,
        undefined,
        undefined,
        undefined,
        cardOffer(ctx),
      ).map((card) => card.id as string)
    : null;
  return { view, against, listed };
}

function campaign(ctx: Ctx, a: CampaignArgs): DeckValidation {
  return validateDeck(a.deck, ctx.cards, {
    campaign: a.context,
    ...(ctx.offer?.lifts ? { lifts: ctx.offer.lifts } : {}),
  });
}

function verdicts(ctx: Ctx, a: VerdictsArgs): readonly DeckVerdict[] {
  return a.decks.map((deck) => verdictOf(deck, ctx.cards, POOL_VERSION, ctx.deps, ctx.offer?.lifts));
}

const OPS: { readonly [K in PoolOpName]: (ctx: Ctx, args: PoolArgs<K>) => PoolAnswer<K> } = {
  builder,
  refusals,
  choices,
  decksPool,
  games,
  deckState,
  campaign,
  verdicts,
  nameIndex: (ctx) => nameIndexDataOf(ctx.cards),
};

/** How many values of one blob name are kept: a request names the value it was made with, and a newer one may have landed since. */
const BLOB_KEEP = 4;

export class PoolHost {
  readonly #source: PoolSource;
  readonly #blobs = new Map<BlobName, Map<number, unknown>>();
  readonly #rankingMaps = new WeakMap<object, ReadonlyMap<string, number>>();

  constructor(source: PoolSource) {
    this.#source = source;
  }

  /** Keeps `value` under `name` as blob `id` (the id the request refers to it by); the newest few stay. */
  setBlob(name: BlobName, value: unknown, id = 0): void {
    let held = this.#blobs.get(name);
    if (!held) this.#blobs.set(name, (held = new Map()));
    held.set(id, value);
    while (held.size > BLOB_KEEP) held.delete(held.keys().next().value!);
  }

  /** The cards this host builds against. */
  get cards(): readonly AnyCard[] {
    return this.#source.cards();
  }

  #blob(name: BlobName, ref: BlobRef): unknown {
    if (ref === null) return undefined;
    const value = this.#blobs.get(name)?.get(ref);
    // A value the request names that is gone is an error, never another value: the client works the request out itself.
    if (value === undefined) throw new Error(`pool worker: ${name} blob ${ref} is not held`);
    return value;
  }

  run<K extends PoolOpName>(op: K, args: PoolArgs<K>): PoolAnswer<K> {
    const cards = this.#source.cards();
    const byId = byIdOf(cards);
    const ctx: Ctx = {
      cards,
      byId,
      deps: this.#source.deps(),
      offer: this.#source.offer?.(),
      identity: (id) => {
        const card = byId.get(id);
        if (card?.type !== "hero_identity") throw new Error(`pool worker: ${id} is not a hero identity`);
        return card;
      },
      ranking: (ref) => {
        const entries = this.#blob("ranking", ref) as readonly (readonly [string, number])[] | undefined;
        if (!entries) return undefined;
        let map = this.#rankingMaps.get(entries);
        if (!map) this.#rankingMaps.set(entries, (map = new Map(entries)));
        return map;
      },
      insights: (name, ref) => (this.#blob(name, ref) as DeckInsights | undefined) ?? null,
    };
    return (OPS[op] as (ctx: Ctx, args: PoolArgs<K>) => PoolAnswer<K>)(ctx, args);
  }
}
