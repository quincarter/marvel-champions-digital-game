/**
 * What Take your seats knows about the decks and the table: the deck options validated once per list, each deck's verdict
 * for the active seat (asked of the engine's seat options, never worked out here), the Team-Up insights, the roster's
 * shelves with the hero groups and the Random candidates. The scene owns the draft and the search; this reads them (`draft`
 * is set by the scene before each read) and decides nothing about the screen.
 */
import { deckDisplayName, identityLabelOf } from "../../view/deck-names.js";
import { communityDeckGateNow, heroHiddenNow, onlyMyPacks } from "../../progression/my-packs.js";
import type { AnyCard, CoreAspect, Deck } from "@mc/content";
import { SELECTABLE_ASPECTS, aspectCountFor } from "../../view/deck-builder-model.js";
import type { RosterFilter } from "../../view/roster-filter.js";
import { HERO_ART, heroArtForIdentity } from "../../art/hero-art.js";
import { artFor, artLanguageNow } from "../../art/art-source.js";
import { packPictureFor, packShipsCardImage } from "../../art/pack-art.js";
import type { Picture } from "../../art/pictures.js";
import type { PromoSet } from "../../art/promo-art.js";
import {
  POOL_VERSION,
  currentCardsById,
  currentDeps,
  currentHeroShelfPacks,
  currentPool,
  currentPoolKey,
} from "../../content/pool.js";
import { isCommunityDeckId, testedDeckLockOf } from "../../view/community-decks-model.js";
import { isCustomCard } from "../../view/custom-content.js";
import { cachedDeckOption, deckOptionOf, type DeckOption } from "../../view/deck-list-model.js";
import { rankShelvesByScore } from "../../view/deck-search.js";
import { groupShelvesByHero, heroGroupKeyOf, heroPacksOf, type HeroDeckGroup } from "../../view/hero-deck-groups.js";
import { customHeroTilePicture, heroTilePicture } from "../../view/hero-art-choice.js";
import {
  heroPassesChips,
  randomHeroCandidatesOf,
  takeableHeroesOf,
  type RandomHeroCandidate,
} from "../../view/hero-random.js";
import { withSelectionPinned } from "../../view/roster-filter.js";
import {
  azShelvesOf,
  cycleShelvesOf,
  withTestedShelf,
  type Shelf,
  type ShelfCandidate,
} from "../../view/roster-shelves.js";
import { pairCatalogOf, seatInsightsOf, type PairCatalog, type SeatInsights } from "../../view/seat-recommendations.js";
import { activeSeatRosterOf, type ActiveSeatRosterEntry } from "../../view/seat-slots.js";
import { seatableDeckOptionsOf, testedCatalog } from "../../view/seatable-decks.js";
import type { SeatableStatuses } from "../../view/seatable-statuses.js";
import { seatOptions, type SeatOption } from "../../view/seats.js";
import { MAX_SEATS } from "../../view/seats-layout.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import { foldShelves } from "../../view/shelf-folds.js";
import { appSession } from "../../session.js";
import { unlocks } from "../../progression/progression.js";
import type { HeroArt, RandomHeroFrom } from "../../settings.js";

/** The Recommended shelf: the first shelf of the roster, at most this many tiles. */
export const REC_LIMIT = 6;
/** The Recommended shelf's id among the roster's shelves: always the first, and only while there is someone to recommend. */
export const REC_SHELF_ID = "recommended";

/** What shuts a deck to this player: a precon's hero, or a tested community deck's hero or card wave. Null when it may be seated. */
export function deckLockOf(deck: Deck): string | null {
  return testedDeckLockOf(deck, testedCatalog(), currentPool(), communityDeckGateNow()) ?? unlocks().deckLock(deck);
}

/** The pool's Team-Up pairs, derived once: the pool never changes under a running app, but a pack that finishes loading does. */
let pairCatalog: { readonly key: string; readonly catalog: PairCatalog } | null = null;
const seatPairCatalog = (): PairCatalog => {
  const key = currentPoolKey();
  if (pairCatalog?.key !== key) pairCatalog = { key, catalog: pairCatalogOf(currentCardsById()) };
  return pairCatalog.catalog;
};

/** The aspects a deck may choose that have cards in the pool now (the 'Pool aspect only with its pack), read once per pool. */
let tinkererAspectsFor: { readonly key: string; readonly aspects: readonly CoreAspect[] } | null = null;
export function tinkererAspectsInPool(): readonly CoreAspect[] {
  const key = currentPoolKey();
  if (tinkererAspectsFor?.key !== key) {
    const present = new Set<string>();
    for (const card of currentPool()) if ("aspect" in card && typeof card.aspect === "string") present.add(card.aspect);
    tinkererAspectsFor = { key, aspects: SELECTABLE_ASPECTS.filter((aspect) => present.has(aspect)) };
  }
  return tinkererAspectsFor.aspects;
}

export interface SeatsBookInput {
  readonly draft: SetupDraft;
  /** The text search's last answer (deck id to score), or null with no search; and the text it answers. */
  readonly ranking: ReadonlyMap<string, number> | null;
  readonly folded: ReadonlySet<string>;
}

export class SeatsBook {
  draft!: SetupDraft;
  ranking: ReadonlyMap<string, number> | null = null;
  folded: ReadonlySet<string> = new Set();
  savedDecks: readonly Deck[] = [];
  /** Each hero shown, with the decks that pass the filters; rebuilt with the shelves. */
  heroGroups: ReadonlyMap<string, HeroDeckGroup<DeckOption>> = new Map();
  /** The hero tiles' art choice, read once a compose: every tile asks. */
  tileArt: { readonly choice: HeroArt; readonly earned: readonly PromoSet[] } = { choice: "game", earned: [] };
  readonly #heroArtCache = new Map<string, Picture | null>();
  /** The pool worker's judge of the decks (`view/seatable-statuses.ts`); without one every deck is judged here. */
  statuses: SeatableStatuses | null = null;
  /** Bumped when the worker's verdicts arrive, so the options are read again. */
  #epoch = 0;
  #optionsFor: {
    saved: readonly Deck[];
    pool: readonly AnyCard[];
    epoch: number;
    seats: string;
    options: readonly DeckOption[];
  } | null = null;

  /** The worker answered: the next read takes its verdicts. */
  statusesChanged(): void {
    this.#epoch += 1;
  }

  /** A deck the player pressed while the worker is still judging it: judged here, now (one deck), and the options read again. */
  judgeNow(deck: Deck): void {
    if (cachedDeckOption(deck, currentPool(), POOL_VERSION, currentDeps()) !== null) return;
    deckOptionOf(deck, currentPool(), POOL_VERSION, currentDeps());
    this.statusesChanged();
  }

  /** Every deck's status, read once per saved-deck list, pool, seating and worker answer rather than once per redraw. */
  deckOptions(): readonly DeckOption[] {
    const seats = (this.draft?.seats ?? []).join("|");
    const known = this.#optionsFor;
    if (
      known?.saved === this.savedDecks &&
      known.pool === currentPool() &&
      known.epoch === this.#epoch &&
      known.seats === seats
    )
      return known.options;
    const options = this.statuses
      ? // The seated decks are judged at once (the table and Play read them); the rest come from the worker.
        this.statuses.optionsOf(this.savedDecks, new Set(this.draft?.seats ?? []))
      : seatableDeckOptionsOf(this.savedDecks, currentPool(), POOL_VERSION, currentDeps());
    this.#optionsFor = { saved: this.savedDecks, pool: currentPool(), epoch: this.#epoch, seats, options };
    return options;
  }

  /**
   * Legality as if the active seat were empty: picking a new hero for that seat always replaces its occupant, so "N seats
   * is the maximum" and the unique-identity checks are asked against the table without it.
   */
  seatOptionsExcludingActive(deckOptions: readonly DeckOption[]): readonly SeatOption[] {
    const others = this.draft.seats.filter((_, i) => i !== this.draft.activeSeatIndex);
    // A hero the player has not unlocked is shown, dimmed, with what opens it, never hidden.
    return seatOptions(deckOptions, others, currentCardsById(), MAX_SEATS).map((option) => {
      if (option.seated) return option;
      const deck = deckOptions.find((candidate) => (candidate.deck.id as string) === option.deckId);
      const lock = deck ? deckLockOf(deck.deck) : null;
      return lock ? { ...option, blockedBy: lock } : option;
    });
  }

  seating(deckOptions: readonly DeckOption[]): ReadonlyMap<string, SeatOption> {
    return new Map(this.seatOptionsExcludingActive(deckOptions).map((o) => [o.deckId, o]));
  }

  /** The roster's per-deck seating facts for the active seat, as the shelves and the deck submenu read them. */
  activeRoster(deckOptions: readonly DeckOption[]): ReadonlyMap<string, ActiveSeatRosterEntry> {
    return new Map(
      activeSeatRosterOf(
        this.seatOptionsExcludingActive(deckOptions),
        this.draft.seats,
        this.draft.activeSeatIndex,
      ).map((e) => [e.deckId, e]),
    );
  }

  /** Why the table can't be dealt yet: a seated hero that has since been locked again (Settings, Unlocks). */
  tableLock(deckOptions: readonly DeckOption[]): string | null {
    for (const deckId of this.draft.seats) {
      const deck = deckOptions.find((candidate) => (candidate.deck.id as string) === deckId);
      const lock = deck ? deckLockOf(deck.deck) : null;
      if (lock) return `${identityLabelOf(deck!) ?? deckDisplayName(deck!.deck)}: ${lock}`;
    }
    return null;
  }

  groupKeyOf(option: DeckOption): string {
    return heroGroupKeyOf(this.ranking !== null, option.deck.identityCardId as string, option.deck.id as string);
  }

  groupOf(option: DeckOption): HeroDeckGroup<DeckOption> | undefined {
    return this.heroGroups.get(this.groupKeyOf(option));
  }

  /** The hero tiles the Recommended shelf and the detail panel's "why" read: one analysis per redraw. */
  insights(deckOptions: readonly DeckOption[], seating: ReadonlyMap<string, SeatOption>): SeatInsights {
    const seated = this.draft.seats
      .map((id) => deckOptions.find((o) => (o.deck.id as string) === id)?.deck)
      .filter((deck): deck is Deck => deck !== undefined);
    const candidates = takeableHeroesOf(
      deckOptions,
      (deckId) => seating.get(deckId)?.blockedBy ?? null,
      this.draft.heroFilter,
      this.ranking,
    ).map(({ option, shown }) => ({ deck: option.deck, shown }));
    return seatInsightsOf({
      seated,
      activeSeatIndex: this.draft.activeSeatIndex,
      candidates,
      pool: currentCardsById(),
      catalog: seatPairCatalog(),
      limit: REC_LIMIT,
    });
  }

  /** The insights for the table as it is now (the detail panel follows the pointer and focus without a full compose). */
  insightsNow(): SeatInsights {
    const options = this.deckOptions();
    return this.insights(options, this.seating(options));
  }

  /** The decks Random may seat: the roster's own checks, the chips and the search, the seat's own hero left out. */
  randomCandidates(
    deckOptions: readonly DeckOption[],
    seating: ReadonlyMap<string, SeatOption>,
    rankedFor: string | null,
    from: RandomHeroFrom = appSession().settings.randomHeroFrom,
    filter: RosterFilter = this.draft.heroFilter,
  ): readonly RandomHeroCandidate[] {
    const ownDeckId = this.draft.seats[this.draft.activeSeatIndex];
    const own = ownDeckId ? deckOptions.find((o) => (o.deck.id as string) === ownDeckId) : undefined;
    return randomHeroCandidatesOf(
      deckOptions,
      (deckId) => {
        const seat = seating.get(deckId);
        // `blockedBy` is null for a deck at another seat, which the roster lets the player take out; Random takes no second.
        return seat?.blockedBy ?? (seat?.seated ? "seated" : null);
      },
      filter,
      this.ranking,
      own?.deck.identityCardId as string | undefined,
      rankedFor,
      from,
    );
  }

  /**
   * The Tinkerer's candidates (#1558): Random's, with the aspect chip lifted so a hero with no deck in that aspect can still
   * be rolled; the roll itself then always includes the chip's aspect (`tinkererRoll`'s `required`).
   */
  tinkererCandidates(
    deckOptions: readonly DeckOption[],
    seating: ReadonlyMap<string, SeatOption>,
    rankedFor: string | null,
  ): readonly RandomHeroCandidate[] {
    const { aspect: _aspect, ...rest } = this.draft.heroFilter;
    return this.randomCandidates(deckOptions, seating, rankedFor, "tinkerer", rest);
  }

  /** How many aspects the hero's identity chooses (one, Spider-Woman's two, Adam Warlock's four), from its card data. */
  aspectCountOf(identityCardId: string): number {
    const card = currentCardsById().get(identityCardId);
    return card?.type === "hero_identity" ? aspectCountFor(card) : 1;
  }

  /** The pack shelves: by wave or A to Z, one tile per hero, ranked by the search, folded as the player left them. */
  shelves(
    deckOptions: readonly DeckOption[],
    seating: ReadonlyMap<string, SeatOption>,
    active: ReadonlyMap<string, ActiveSeatRosterEntry>,
  ): readonly Shelf<DeckOption>[] {
    const heroPacks = heroPacksOf(
      deckOptions,
      (option) => option.deck.identityCardId as string,
      (option) => (option.deck.source.kind === "precon" ? (option.deck.source.packCode as string) : null),
    );
    const myPacksOn = onlyMyPacks();
    const candidates: ShelfCandidate<DeckOption>[] = withSelectionPinned(
      deckOptions,
      () => true,
      (option) => active.get(option.deck.id as string)?.isActiveSeat ?? false,
    ).map((option) => {
      // A hero's saved and community decks sit on the shelf of the hero's own pack, beside its precons: one tile per hero.
      const packCode = heroPacks.get(option.deck.identityCardId as string) ?? null;
      const chipsOk = heroPassesChips(
        option.deck,
        this.draft.heroFilter,
        seating.get(option.deck.id as string)?.blockedBy ?? null,
      );
      // "My packs" (issue #1302) hides a locked hero's decks, never the seat being filled.
      const mine =
        (active.get(option.deck.id as string)?.isActiveSeat ?? false) ||
        !heroHiddenNow(option.deck.identityCardId as string, myPacksOn);
      return {
        item: option,
        packCode,
        searchHaystacks: [],
        passesChips: chipsOk && mine && (this.ranking === null || this.ranking.has(option.deck.id as string)),
      };
    });
    const shelves =
      this.draft.heroSortMode === "az"
        ? azShelvesOf(
            candidates,
            "",
            (option) => option.identityName ?? option.deck.name,
            (option) => option.deck.name,
          )
        : cycleShelvesOf(candidates, currentHeroShelfPacks(), "");
    const grouped = groupShelvesByHero(
      withTestedShelf(shelves, (option) => isCommunityDeckId(option.deck.id as string)),
      (option) => this.groupKeyOf(option),
      (option) => {
        const entry = active.get(option.deck.id as string);
        if (entry?.isActiveSeat) return 4;
        if (entry?.seatIndex !== null && entry?.seatIndex !== undefined) return 3;
        const lock = deckLockOf(option.deck);
        return !entry?.blockedBy && !lock ? 2 : !lock ? 1 : 0;
      },
    );
    this.heroGroups = grouped.groups;
    const ranking = this.ranking;
    const ordered = ranking
      ? rankShelvesByScore(grouped.shelves, (option) => ranking.get(option.deck.id as string) ?? 0)
      : grouped.shelves;
    const filter = this.draft.heroFilter;
    const filtering = ranking !== null || !!filter.aspect || !!filter.source || !!filter.playableOnly || onlyMyPacks();
    return foldShelves(ordered, this.folded, filtering);
  }

  /**
   * The hero's own artwork, picked once per visit so a redraw does not reshuffle a hero with several pictures. Card or
   * Promo art (`Settings.heroArt`) goes first. An installed pack's hero follows the same choice (`customHeroTilePicture`).
   */
  heroPictureFor(identityId: string): Picture | null {
    const { choice, earned } = this.tileArt;
    if (isCustomCard(identityId)) {
      const identity = currentCardsById().get(identityId);
      return customHeroTilePicture(choice, {
        card: () => artFor(identity, { kind: "hero" }),
        shipsCard: () => packShipsCardImage(identityId, artLanguageNow()),
        picture: () => packPictureFor("hero", identityId),
      });
    }
    const chosen = heroTilePicture(choice, currentCardsById().get(identityId), earned, appSession().settings.promoArt);
    if (chosen) return chosen;
    if (!this.#heroArtCache.has(identityId)) {
      this.#heroArtCache.set(identityId, heroArtForIdentity(HERO_ART, identityId, currentPool()));
    }
    return this.#heroArtCache.get(identityId) ?? null;
  }
}
