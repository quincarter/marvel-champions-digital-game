/**
 * Everything the deck builder remembers while it is open, and the lists it derives from that: the pool the player may
 * browse, the rules' and the campaign's refusals, and whether there are unsaved changes. No Phaser and no drawing: the
 * scene turns this into the page's model (`builder-model.ts`) and answers the page's events (`builder-actions.ts`).
 */
import type { AnyCard, CardId, CoreAspect, Deck, HeroIdentityCard } from "@mc/content";
import type { GlobalVillainCards } from "@mc/sync-worker/global-protocol";
import { artLanguageNow } from "../../art/art-source.js";
import type { SeatDeckSource } from "../../campaign/seat-deck-source.js";
import { appSession } from "../../session.js";
import { campaignPool } from "../../content/campaign-pool.js";
import { poolSourceOf, poolSpecOf } from "../../content/pool-spec.js";
import {
  DEFAULT_POOL_SORT,
  deckRuleRefusal,
  hasUnsavedChanges,
  type DeckBuildingRules,
  type PoolFilter,
  type PoolSort,
} from "../../view/deck-builder-model.js";
import type { DeckListSort } from "../../view/deck-stats.js";
import type { DeckBuilderTab } from "../../view/deck-builder-tabs.js";
import type { DeckInsights } from "../../view/deck-insights.js";
import type { AgainstSource } from "../../view/global-stats-ui.js";
import type { GlobalLoad } from "../../global-stats/global-stats-client.js";
import {
  campaignDeckEditModel,
  prohibitedCampaignCardIds,
  removedFromCampaignCardIds,
  type CampaignDeckEditModel,
  campaignRefusesAdd,
  campaignRefusesCut,
  type CampaignDeckEditRow,
  type BeforeLoad,
} from "../../view/campaign-deck-edit-model.js";
import { aspectOutsideDeck, type DeckCardOffer, type DeckLiftSettings, type DeckValidation } from "@mc/engine";
import { cardOfferOf, currentDeckLifts } from "../../packs/deck-availability.js";
import { CardPoolSearch } from "../../view/card-pool-search.js";
import { DeckSearchClient } from "../../view/deck-search-client.js";
import { PoolClient, rankingBlob, type PoolTransport, type Read } from "../../view/pool-client.js";
import type { ChoicesAnswer, DeckStateAnswer } from "../../view/pool-protocol.js";
import type { CampaignReturn } from "../campaign/routes.js";
import { RefusalBook, rulesArgOf } from "./refusal-book.js";
import { cardById, packInfos, poolNow } from "./pool-data.js";
import { switchedOffRuleCards } from "../../packs/game-packs.js";
import type { PoolView } from "../../components/deck-builder/mc-pool-list/mc-pool-list.types.js";
import type { DeckBuilderCampaignData } from "../deck-builder.js";

/** How long a verdict on its way is shown quietly before the line says "Checking". */
export const VERDICT_GRACE_MS = 250;

export interface RecordFacts {
  /** The deck has been in a game: what it carries on no longer follows how much is changed. */
  readonly started: boolean;
  /** How many games it would carry on, and from which deck. */
  readonly carried: number;
  readonly parentName: string;
  readonly parentNewestStart: number | null;
}

export class BuilderState {
  identity: HeroIdentityCard | null = null;
  deck: Deck | null = null;
  filter: PoolFilter = {};
  sort: PoolSort = DEFAULT_POOL_SORT;
  filterText = "";
  deckSort: DeckListSort = "aspect";
  poolView: PoolView = "grid";
  /** The left rail's chart on a wide screen: the cost curve, or the draw odds (issue #531). */
  chartTab: "curve" | "odds" = "curve";
  /** The odds' group (`deck-odds.ts`) and how many cards are drawn; null is the first group / the opening hand. */
  oddsGroup: string | null = null;
  oddsDraws: number | null = null;
  status: string | null = null;
  /** The id of the deck this visit last saved, so Back can hand it to Decks to select. */
  savedDeckId: string | null = null;
  /** The deck as storage holds it (null while it was never saved): what "unsaved changes" and Delete compare against. */
  savedDeck: Deck | null = null;
  /** `savedDeck` was first saved in this visit, so no game can have been played with it yet. */
  savedFirstHere = false;
  /** Back was pressed once with unsaved changes: the next press leaves without saving. */
  leaveArmed = false;
  /** Delete was pressed once: the next press deletes the saved deck. */
  deleteArmed = false;
  busy = false;
  /** New deck's "Start from" step: the hero picked, while the player chooses an empty deck or one of its precons. */
  startFor: HeroIdentityCard | null = null;
  /** A campaign seat's "Load a deck" step is up (issue #1150): the seat's saved decks and precons, to load over the deck. */
  loadOpen = false;
  /** The saved decks of the campaign seat's hero, for Load a deck; null until storage answers. */
  loadDecks: readonly Deck[] | null = null;
  /** Storage refused the read of the saved decks: Load a deck reads them again when pressed, rather than listing none. */
  loadDecksFailed = false;
  /** The deck as it stood before this visit's first load, unsaved edits and all: Load a deck offers it back first. */
  beforeLoad: BeforeLoad<Deck> | null = null;
  /** The deck this visit loaded over the seat's, so Save says which one the seat now plays; null with none loaded. */
  loadedFrom: SeatDeckSource | null = null;
  identitySearch = "";
  /** The pool search and the hero search, ranked off the main thread; new per visit. */
  poolSearch: CardPoolSearch | null = null;
  /**
   * The cards of other aspects a search turned up, listed after the legal matches and not addable (card id -> its
   * aspect); set by `browsable` and empty with no search text.
   */
  outsideAspects: ReadonlyMap<string, CoreAspect> = new Map();
  heroSearch: DeckSearchClient | null = null;
  heroRanking: ReadonlyMap<string, number> | null = null;
  returnTo: CampaignReturn | null = null;
  campaign: DeckBuilderCampaignData | null = null;
  /** Recomputed every compose from `deck` / `campaign`: the row-level marks the pool and the deck list both read. */
  campaignModel: CampaignDeckEditModel | null = null;
  /** The campaign verdict for the open deck has not come back from the worker yet: the deck is not shown as legal. */
  campaignChecking = false;
  campaignRows: ReadonlyMap<string, CampaignDeckEditRow> = new Map();
  /** The narrow layout's tab (issue #544); `railTab` is the wide layout's. `setTab` keeps the two in step. */
  tab: DeckBuilderTab = "pool";
  railTab: "deck" | "games" = "deck";
  /** A phone folds the pool's filters behind a Filters chip; whether it is open. */
  filtersOpen = false;
  /** Which aspect's inline tip (G10b) is open, if any. */
  aspectTipOpen: CoreAspect | null = null;
  /** What the player's finished games say about this hero's cards (issue #529 C2); null until the stats worker answers. */
  insights: DeckInsights | null = null;
  /** For a copied deck, what its record could carry on (#1827); null until read, and for a deck that is no copy. */
  recordFacts: RecordFacts | null = null;
  /** That read, for a Save pressed before it answers. */
  recordFactsRead: Promise<void> | null = null;
  /** The villain "From your games" reads your winning decks against (a stepper); null: the most faced. */
  againstVillain: string | null = null;
  againstSource: AgainstSource = "yours";
  /** Everyone's decks by villain, read when Everyone is chosen or the stepper rests on one; absent: not asked. */
  readonly againstGlobal = new Map<string, GlobalLoad<GlobalVillainCards> | { readonly kind: "reading" }>();
  shareBusy = false;
  shareFailed = false;
  /** When Share first appeared (ms), for the 400 ms grace; null while it is not shown. */
  shareShownAt: number | null = null;
  /** The pool worker's client (the scene sets it, with the redraw its answers ask for); made on first use otherwise. */
  poolClient: PoolClient | null = null;
  /**
   * The worker's read of the open deck's verdict and numbers (`readDeckState`), kept apart from the list: it depends on the
   * deck and the pool alone, so a search or a filter in flight never freezes it. Its `fresh` says whether it is for the deck as it
   * stands; a verdict that is not fresh is shown as "Checking", never as legal or illegal.
   */
  deckRead: Read<DeckStateAnswer> | null = null;
  /**
   * The verdict on the deck as it will be dealt, asked only while the deck holds a card a mod's checklist has switched
   * off (issue #1443: the game leaves it out at the start, which can leave the deck short). Null otherwise.
   */
  dealtRead: Read<DeckStateAnswer> | null = null;
  /** The same question in a campaign's deck edit, judged with the campaign's context (the "campaign" op). */
  dealtCampaignRead: Read<DeckValidation> | null = null;
  /** The pool list has no answer for what it is showing yet (a new hero, a new search): the list says it is searching. */
  listLoading = true;
  /** The clock the verdict's grace is read on (a test sets it). */
  now: () => number = () => Date.now();
  /** The words the legality line last showed for a current verdict: what stays, dimmed, while the next one is on its way. */
  lastVerdictText = "";
  #pendingSince: number | null = null;
  #graceTimer: ReturnType<typeof setTimeout> | null = null;
  /** Choice presses wait their turn: each is worked out against the filter as it stands when it runs. */
  readonly #choiceQueue: { readonly deck: Deck; readonly then: (choices: ChoicesAnswer) => void }[] = [];
  #choiceBusy = false;
  readonly #book = new RefusalBook(
    () => {
      const client = this.client();
      return {
        get async() {
          return client.async;
        },
        ask: (args, done, fail) => void client.ask("refusals", () => args, done, fail),
      };
    },
    () => this.onAnswer(),
  );
  /** Called when a worker answer lands that the page must be drawn again for; the scene sets it. */
  onAnswer: () => void = () => undefined;

  /** The cards this screen builds against: everything installed, and in a campaign the run's own pack copies too. */
  pool(): readonly AnyCard[] {
    return this.campaign ? campaignPool() : poolNow();
  }

  /** `deck`'s own campaign row, by card id: null outside campaign mode or for a card with no line yet. */
  campaignRowFor(cardId: string): CampaignDeckEditRow | null {
    return this.campaignRows.get(cardId) ?? null;
  }

  /** The campaign's model for the deck as it stands; null outside campaign mode. */
  refreshCampaign(): void {
    const { campaign, deck } = this;
    // The engine's campaign verdict is worked out by the pool worker. Until an answer for this very deck has landed the
    // deck is "checking": never shown as legal, and never trusted by a press that acts on it (`campaignModelNow`).
    const read =
      campaign && deck ? this.client().read("campaign", "campaign", () => ({ deck, context: campaign.context })) : null;
    this.campaignChecking = read !== null && !read.fresh;
    this.campaignModel =
      campaign && deck
        ? campaignDeckEditModel(deck, this.pool(), campaign.context, campaign.grants, read?.value ?? { ok: true })
        : null;
    this.campaignRows = new Map(this.campaignModel?.rows.map((row) => [row.cardId as string, row]));
  }

  /**
   * Whether a press may add one copy of `cardId`, decided on the state as it is now and never on a worker answer that
   * may be old or not yet here: the campaign's row marks (rebuilt from the engine's verdict), a card the campaign removed or
   * prohibited (RRG 1.8 p. 29, MC27 p. 4) that the deck does not hold, and a card of an aspect the deck did not choose.
   */
  addRefusedNow(deck: Deck, cardId: CardId): boolean {
    const now = this.campaignModelNow();
    const row = now?.rows.find((r) => r.cardId === cardId) ?? null;
    if (campaignRefusesAdd(row, now?.editingDisabled ?? false)) return true;
    const held = deck.cards.some((line) => line.cardId === cardId && line.quantity > 0);
    if (
      !held &&
      (this.removedFromCampaignIds()?.has(cardId as string) || this.prohibitedCampaignIds()?.has(cardId as string))
    )
      return true;
    const card = cardById().get(cardId as string);
    return (
      card !== undefined &&
      this.identity !== null &&
      aspectOutsideDeck(card, this.identity, deck.aspects, this.offer()) !== null
    );
  }

  /** Whether a press may remove one copy of `cardId`: the campaign's marks as they are now. */
  removeRefusedNow(cardId: CardId): boolean {
    const now = this.campaignModelNow();
    const row = now?.rows.find((r) => r.cardId === cardId) ?? null;
    return campaignRefusesCut(row, now?.editingDisabled ?? false);
  }

  /** The campaign's model with the engine's verdict worked out here, now: for a press that acts on the verdict. */
  campaignModelNow(): CampaignDeckEditModel | null {
    const { campaign, deck } = this;
    return campaign && deck
      ? campaignDeckEditModel(deck, this.pool(), campaign.context, campaign.grants, undefined, this.lifts())
      : null;
  }

  /** `null` (none) or the lifts recorded for a seat this device does not hold; undefined: the player's own live setting. */
  #recordedLifts(): DeckLiftSettings | null | undefined {
    return this.campaign?.recordedLifts;
  }

  /** The lifts this deck is offered and judged under: the seat's recorded ones for another player's seat, else the player's own. */
  lifts(): DeckLiftSettings | undefined {
    const recorded = this.#recordedLifts();
    return recorded === undefined ? currentDeckLifts() : (recorded ?? undefined);
  }

  /** The player's own deck builder availability and this deck's campaign, as the engine's per-card questions take it. */
  offer(): DeckCardOffer | undefined {
    return cardOfferOf(this.lifts(), this.campaign?.context.campaignId);
  }

  /** The deck-building rule settings (Settings > Gameplay, issue #531). Campaign decks follow their campaign's rules. */
  rules(): DeckBuildingRules {
    const settings = appSession().settings;
    return this.campaign
      ? { signature: "free", copyLimits: false }
      : { signature: settings.deckSignatureCards, copyLimits: settings.deckCopyLimits };
  }

  /** The pool worker's client for this visit, made on first use (the scene makes its own over its search worker). */
  client(): PoolClient {
    return (this.poolClient ??= this.makeClient(new DeckSearchClient()));
  }

  /** A pool client over `transport` that asks this screen to draw again when an answer lands. */
  makeClient(transport: PoolTransport): PoolClient {
    return new PoolClient(
      transport,
      {
        spec: () => poolSpecOf(this.campaign !== null, this.campaign?.context.campaignId, this.#recordedLifts()),
        source: () => poolSourceOf(() => this.campaign !== null),
      },
      () => this.onAnswer(),
    );
  }

  /** Why the rule settings refuse adding (`1`) or removing (`-1`) one `cardId`, or null; asked of the worker, as a draw wants it. */
  ruleRefusal(deck: Deck, cardId: CardId, step: 1 | -1): string | null {
    if (!this.identity) return null;
    return this.#book.lookup(
      { identityId: this.identity.id as string, deck, rules: rulesArgOf(this.rules()) },
      this.client().revision(),
      cardId,
      step,
    );
  }

  /** The same verdict, worked out here at once: for a press that acts on it, which must not read a stale answer. */
  ruleRefusalNow(deck: Deck, cardId: CardId, step: 1 | -1): string | null {
    if (!this.identity) return null;
    return deckRuleRefusal(deck, this.identity, this.pool(), cardId, step, this.rules(), this.lifts());
  }

  /**
   * The trait, pack and cycle choices the filter steppers walk, to `then` once the worker has worked them out. Presses are
   * taken in turn (a controller stepping quickly is not answered out of order): each is asked against the filter as it
   * stands when its turn comes, and is dropped if the hero or the aspects changed meanwhile, or asked again if the filter did.
   */
  withChoices(deck: Deck, then: (choices: ChoicesAnswer) => void): void {
    this.#choiceQueue.push({ deck, then });
    this.#pumpChoices();
  }

  #pumpChoices(): void {
    if (this.#choiceBusy) return;
    const job = this.#choiceQueue.shift();
    const identity = this.identity;
    if (!job) return;
    if (!identity || !this.deck || this.deck.aspects.join() !== job.deck.aspects.join()) {
      // The context the press was made in is gone: nothing queued behind it is about it either.
      this.#choiceQueue.length = 0;
      return;
    }
    const filter = this.poolSearch?.filterFor(this.filter) ?? this.filter;
    const stateFilter = this.filter;
    this.#choiceBusy = true;
    this.client().ask(
      "choices",
      () => ({ identityId: identity.id as string, aspects: job.deck.aspects, filter, packs: packInfos() }),
      (choices) => {
        this.#choiceBusy = false;
        if (this.identity !== identity || !this.deck || this.deck.aspects.join() !== job.deck.aspects.join()) {
          this.#choiceQueue.length = 0;
          return;
        }
        // The filter moved while the answer was out (a chip, a search): the choices are for another filter, so ask again.
        if (this.filter !== stateFilter) this.#choiceQueue.unshift(job);
        else job.then(choices);
        this.#pumpChoices();
      },
      () => {
        this.#choiceBusy = false;
        this.#pumpChoices();
      },
    );
  }

  /** The open deck differs from what storage holds (or was never saved), so leaving would lose something. */
  isDirty(): boolean {
    if (this.deck === null || this.identity === null) return false;
    // A reward a load left out (issue #1150), and which deck was loaded (issue #1655), are only in the builder until Save,
    // even where the cards match the saved deck.
    return (
      hasUnsavedChanges(this.deck, this.savedDeck) ||
      (this.beforeLoad?.loadCut.length ?? 0) > 0 ||
      this.loadedFrom !== null
    );
  }

  /** Cards this screen must never offer to *add*: RRG 1.8 p. 29 removals from the campaign; null outside campaign mode. */
  removedFromCampaignIds(): ReadonlySet<string> | null {
    return this.campaign ? new Set([...removedFromCampaignCardIds(this.campaign.context)].map(String)) : null;
  }

  /** Cards this screen must never offer to *add*: MC27 p. 4's `Campaign.prohibited.cardIds`; null outside campaign mode. */
  prohibitedCampaignIds(): ReadonlySet<string> | null {
    return this.campaign ? new Set([...prohibitedCampaignCardIds(this.campaign.context)].map(String)) : null;
  }
  /** Asks the pool worker for the open deck's verdict and numbers; the page reads `deckRead` (always asked, search or no search). */
  readDeckState(deck: Deck): void {
    const off = switchedOffRuleCards();
    const held = off.size > 0 && deck.cards.some((line) => off.has(line.cardId as string));
    const stripped = (): Deck => ({ ...deck, cards: deck.cards.filter((line) => !off.has(line.cardId as string)) });
    const campaign = this.campaign;
    this.dealtRead =
      held && !campaign
        ? this.client().read(
            "dealt",
            "deckState",
            () => ({ deck: stripped() }),
            () => deck.id as string,
          )
        : null;
    this.dealtCampaignRead =
      held && campaign
        ? this.client().read("dealt", "campaign", () => ({ deck: stripped(), context: campaign.context }))
        : null;
    this.deckRead = this.client().read(
      "deckState",
      "deckState",
      () => ({ deck }),
      () => deck.id as string,
    );
    if (this.deckRead.fresh) {
      this.#pendingSince = null;
      if (this.#graceTimer !== null) clearTimeout(this.#graceTimer);
      this.#graceTimer = null;
    } else if (this.#pendingSince === null) {
      // The verdict for the edited deck is out. For a moment the line stays quiet (a fast answer shows no "Checking" at all);
      // if it has not landed when the grace ends, the page is drawn again and says so.
      this.#pendingSince = this.now();
      this.#graceTimer = setTimeout(() => {
        this.#graceTimer = null;
        this.onAnswer();
      }, VERDICT_GRACE_MS);
    }
  }

  /**
   * The verdict on the open deck as it will be dealt, or null when it holds no card a mod's checklist has switched off.
   * `pending`: the answer is not for the deck as it stands yet, so the line says Checking rather than Legal.
   */
  dealtVerdict(): { readonly pending: boolean; readonly validation: DeckValidation | null } | null {
    const deck = this.deck;
    const off = switchedOffRuleCards();
    if (!deck || off.size === 0 || !deck.cards.some((line) => off.has(line.cardId as string))) return null;
    const read = this.campaign ? this.dealtCampaignRead : this.dealtRead;
    const value = read?.value ?? null;
    const validation = value === null ? null : "validation" in value ? value.validation : value;
    return { pending: !(read?.fresh ?? false), validation };
  }

  /** The deck's verdict as the legality line shows it: current, on its way within the grace (quiet), or on its way past it (Checking). */
  verdictPhase(): "fresh" | "grace" | "checking" {
    if (this.deckRead?.fresh ?? false) return "fresh";
    return this.#pendingSince !== null && this.now() - this.#pendingSince < VERDICT_GRACE_MS ? "grace" : "checking";
  }

  /**
   * The cards the pool lists for `deck`: `browsablePool` narrowed for the rules, the search and campaign mode, worked out
   * by the pool worker (`view/pool-host.ts`). An answer for the same hero and the same search is listed while a newer one
   * is on its way (a re-sort or a filter never blanks the list); one for another hero or another search is never listed,
   * and a search whose words are still being ranked lists nothing, never the previous text's matches.
   */
  browsable(deck: Deck, identity: HeroIdentityCard): readonly AnyCard[] {
    this.outsideAspects = new Map();
    if (this.poolSearch?.pending) {
      this.listLoading = true;
      return [];
    }
    const ranking = this.poolSearch?.ranking ?? null;
    const filter = this.poolSearch?.filterFor(this.filter) ?? this.filter;
    // A card the deck already holds stays listed even if its rules now refuse it (so its "-" can remove it); campaign
    // mode keeps its own marks for that (`campaignModel`), and its granted lines are never browsable.
    const held = this.campaign ? [] : deck.cards.map((line) => line.cardId as string);
    const { value } = this.client().read(
      "builder",
      "builder",
      (blob) => ({
        identityId: identity.id as string,
        deck,
        filter,
        // The worker has no card language of its own: Type sorts by the label the card shows.
        sort: { ...this.sort, typeLang: artLanguageNow() },
        packs: packInfos(),
        held,
        hideSignature: this.rules().signature === "hidden",
        searched: this.filterText.trim() !== "",
        ranking: blob("ranking", rankingBlob(ranking)),
        removed: this.campaign ? [...(this.removedFromCampaignIds() ?? [])] : null,
        prohibited: this.campaign ? [...(this.prohibitedCampaignIds() ?? [])] : null,
      }),
      // What the list is about: this hero and this search. Another hero's pool, or the previous search's matches, are not retained.
      (args) => `${args.identityId}|${args.ranking}|${args.searched}|${JSON.stringify(args.filter.clauses ?? [])}`,
    );
    this.listLoading = value === null;
    if (!value) return [];
    this.outsideAspects = new Map(value.outside);
    const byId = cardById();
    // A card a mod's checklist has switched off is not offered (issue #1443), unless the deck holds it (so it can be removed).
    const off = switchedOffRuleCards();
    const holds = new Set(deck.cards.map((line) => line.cardId as string));
    return value.ids.flatMap((id) => (off.has(id) && !holds.has(id) ? [] : (byId.get(id) ?? [])));
  }
}
