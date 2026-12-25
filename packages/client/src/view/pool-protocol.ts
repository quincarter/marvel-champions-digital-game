/**
 * What the card-pool worker is asked and what it answers (issue #1091). The worker is the deck-search worker: it holds
 * the card pool (the base game plus the loaded packs, `PoolSpec`) and the search documents, and works out the Decks and
 * deck builder lists, the deck's legality and stats, the stepper choices, the rule refusals and the "From your games"
 * suggestions, so the main thread only renders. Every request carries only small, plain data: cards are named by id
 * (the main thread has the card objects), and anything large and slow to change (a search ranking, the player's
 * insights) is sent once as a named blob and referred to by the request.
 *
 * Types only: `pool-host.ts` does the work, `pool-client.ts` is the main-thread side.
 */
import type { CoreAspect, Deck } from "@mc/content";
import type { CampaignDeckContext, DeckLiftSettings, DeckValidation } from "@mc/engine";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { DeckBuildingRules, PackInfo, PoolFilter, PoolSort, FilterChoice } from "./deck-builder-model.js";
import type { AgainstVillain, FromYourGames } from "./deck-insights.js";
import type { DeckStats } from "./deck-stats.js";
import type { DeckVerdict } from "./deck-list-model.js";
import type { NameIndexData } from "./named-cards-index.js";

/**
 * The pool the worker builds against: the loaded custom packs (the app's browsing pool, `currentPool`), and in a
 * campaign's deck edit the open run's own pack copies on top (`campaignPool`). `key` names the pair, so the worker
 * keeps the pool it has when the key is unchanged. The worker has the base game itself; only packs travel.
 */
export interface PoolSpec {
  /** Names the pool AND the offer below, so a changed setting is a new question and a resent spec. */
  readonly key: string;
  /** Names the pool alone (the packs and the run's), so a changed offer does not rebuild it; absent: `key`. */
  readonly poolKey?: string;
  /**
   * The player's own deck builder availability (`packs/deck-availability.ts`) and the campaign the deck is built for
   * (issue #1443 §1): what `cardOfferedToDeck` and `validateDeck` read beside the pool. Absent: none.
   */
  readonly offer?: PoolOffer;
  readonly loaded: readonly PackRuntime[];
  readonly run: readonly PackRuntime[] | null;
}

/** What a pool question reads besides the cards: the lifts the player's settings give, and the campaign. */
export interface PoolOffer {
  readonly lifts?: DeckLiftSettings;
  readonly campaignId?: string;
}

/** The blobs a request can name: sent once, replaced when the value changes. */
export type BlobName = "ranking" | "insights" | "againstInsights";

/** A request's reference to a blob it reads: the id of the value the client last sent under that name, or null for none. */
export type BlobRef = number | null;

/** The deck builder's list, the deck's verdict and its stats, for one state of the builder. */
export interface BuilderArgs {
  readonly identityId: string;
  readonly deck: Deck;
  /** The filter with the search text's `field:value` clauses already in it. */
  readonly filter: PoolFilter;
  readonly sort: PoolSort;
  readonly packs: readonly PackInfo[];
  /** Cards the deck holds that stay listed whatever the rules say (empty in a campaign). */
  readonly held: readonly string[];
  /** The "hidden" signature setting: the identity's own set leaves the list. */
  readonly hideSignature: boolean;
  /** The search has text, so the cards of other aspects it turns up follow the legal ones. */
  readonly searched: boolean;
  readonly ranking: BlobRef;
  /** Campaign mode's removed and prohibited cards (never offered unless the deck still holds one); null outside it. */
  readonly removed: readonly string[] | null;
  readonly prohibited: readonly string[] | null;
}

export interface BuilderAnswer {
  /** The card ids the pool lists, in order. */
  readonly ids: readonly string[];
  /** Cards listed only because a search found them in another aspect (card id, its aspect). */
  readonly outside: readonly (readonly [string, CoreAspect])[];
}

/** The deck's own verdict and numbers: they depend on the deck and the pool alone, never on a search or a filter. */
export interface DeckStateArgs {
  readonly deck: Deck;
}
export interface DeckStateAnswer {
  readonly validation: DeckValidation;
  readonly stats: DeckStats;
}

/** Why the rule settings refuse adding / removing one copy of each card asked about. */
export interface RefusalsArgs {
  readonly identityId: string;
  readonly deck: Deck;
  readonly rules: DeckBuildingRules;
  readonly ids: readonly string[];
}
export type RefusalsAnswer = Readonly<Record<string, readonly [string | null, string | null]>>;

/** The trait, pack and cycle choices the filter steppers can land on. */
export interface ChoicesArgs {
  readonly identityId: string;
  readonly aspects: readonly CoreAspect[];
  readonly filter: PoolFilter;
  readonly packs: readonly PackInfo[];
}
export interface ChoicesAnswer {
  readonly traits: readonly FilterChoice[];
  readonly packs: readonly FilterChoice[];
  readonly cycles: readonly FilterChoice[];
}

/** The Decks screen's card pool for the selected deck. */
export interface DecksPoolArgs {
  readonly identityId: string;
  readonly deck: Deck;
  readonly filter: PoolFilter;
  /** The packs a pack or wave term names. */
  readonly packs: readonly PackInfo[];
  readonly ranking: BlobRef;
  readonly deckListOnly: boolean;
  readonly byCost: boolean;
}
export interface DecksPoolAnswer {
  readonly ids: readonly string[];
}

/** "From your games" for a deck: the suggestions, and the ids the deck's pool lists (what a suggestion may add). */
export interface GamesArgs {
  readonly insights: BlobRef;
  readonly identityId: string;
  readonly deck: Deck;
  /** The villain to read "Against" for, with where its decks come from (`againstInsights`, or `insights`); null for none. */
  readonly against: { readonly villain: string; readonly own: boolean } | null;
  readonly againstInsights: BlobRef;
  /** Ask for the ids the deck's pool lists (the Decks screen reads them; the builder has its own list). */
  readonly listed: boolean;
}
export interface GamesAnswer {
  readonly view: FromYourGames;
  readonly against: AgainstVillain | null;
  readonly listed: readonly string[] | null;
}

/** The engine's verdict on a deck in a campaign's context (`validateDeck` with `campaign`). */
export interface CampaignArgs {
  readonly deck: Deck;
  readonly context: CampaignDeckContext;
}

/** The engine's verdicts on decks that use custom pack cards, worked out against the loaded packs. */
export interface VerdictsArgs {
  readonly decks: readonly Deck[];
}

export interface PoolOps {
  readonly builder: { readonly args: BuilderArgs; readonly answer: BuilderAnswer };
  readonly refusals: { readonly args: RefusalsArgs; readonly answer: RefusalsAnswer };
  readonly choices: { readonly args: ChoicesArgs; readonly answer: ChoicesAnswer };
  readonly decksPool: { readonly args: DecksPoolArgs; readonly answer: DecksPoolAnswer };
  readonly games: { readonly args: GamesArgs; readonly answer: GamesAnswer };
  readonly deckState: { readonly args: DeckStateArgs; readonly answer: DeckStateAnswer };
  readonly campaign: { readonly args: CampaignArgs; readonly answer: DeckValidation };
  readonly verdicts: { readonly args: VerdictsArgs; readonly answer: readonly DeckVerdict[] };
  /** The names cards go by, for the chips Inspect finds in a card's text (#1679). */
  readonly nameIndex: { readonly args: Readonly<Record<string, never>>; readonly answer: NameIndexData };
}
export type PoolOpName = keyof PoolOps;
export type PoolArgs<K extends PoolOpName> = PoolOps[K]["args"];
export type PoolAnswer<K extends PoolOpName> = PoolOps[K]["answer"];

/** What the search documents are built from, inside the worker: the pool it holds, the card language and the pack names. */
export interface DocumentSpec {
  readonly version: string;
  readonly lang: string;
  readonly packNames: readonly (readonly [string, string])[];
  /** The pool the documents are of: the client sends it ahead of the spec (and never inside it), so documents are never built from an older pool. */
  readonly pool?: PoolSpec;
}

/** Messages the pool channel adds to the deck-search worker's. */
export type PoolMessage =
  | { readonly type: "pool-spec"; readonly spec: PoolSpec }
  | { readonly type: "blob"; readonly name: BlobName; readonly id: number; readonly value: unknown }
  | { readonly type: "docs-spec"; readonly spec: DocumentSpec }
  | { readonly type: "pool"; readonly requestId: number; readonly op: PoolOpName; readonly args: PoolArgs<PoolOpName> };

/** The answer to a `pool` request; `failed` means the worker could not work it out (the client does it itself). */
export interface PoolResponse {
  readonly requestId: number;
  readonly pool: unknown;
  readonly failed: boolean;
}
