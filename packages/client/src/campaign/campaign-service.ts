/**
 * The campaign loop as the client drives it: one object that owns "where is this campaign kept" and "which runner
 * call comes next", so no scene has to get the order of `resolveBetweenGames` → `startGameFromLog` → play →
 * `campaignResultOf` → `applyCampaignResult` right by hand (docs/campaign-mode-design.md §7).
 *
 * Plain TypeScript over a `CampaignStorage` and the engine's own runner — no Phaser — so the whole loop is tested
 * with Vitest against the real MC10 definition.
 *
 * **Nothing half-answered is ever written.** The runner asks one choice at a time and re-runs from the top on every
 * answer (runner.ts's "re-entry is re-running"), so a pending result is returned to the caller with the record
 * untouched, and only a `done` result is persisted. Reloading the page mid-choice therefore asks the same
 * question again with the same options, and a `random` op cannot be rerolled by refreshing.
 */
import { campaignDefinitionOf, gmwBalancedHiddenFields, type GmwBalancedToggleId } from "@mc/cards";
import { CAMPAIGNS as CONTENT_CAMPAIGNS, type Campaign, type CardId, type Deck, type PlayModes } from "@mc/content";
import {
  applyCommands,
  cardsInPlay,
  createCampaignLog,
  removedCardIdsOf,
  resolveBetweenGames,
  switchSeatHero,
  withRemovedCardsOutOfDecks,
  type CampaignChoiceAnswer,
  type CampaignDefinition,
  type CampaignDeps,
  type CampaignGameInput,
  type CampaignLog,
  type CampaignPendingChoice,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type TableRules,
  type CampaignGrant,
} from "@mc/engine";
import type { SessionConfig, SavedGame } from "../engine/host.js";
import type { SaveMeta } from "../engine/game-storage.js";
import { activeAttemptGamesOf } from "./unfolded-game.js";
import {
  CAMPAIGN_STORAGE_SCHEMA,
  ReadOnlyCopyError,
  isOnlineCopy,
  stampOfRecord,
  type PromoteOutcome,
  type PutOutcome,
  type ReplaceCopyOutcome,
  type ReplaceRunOutcome,
  type StoreCopyOutcome,
  type CampaignRecord,
  type CampaignStorage,
  type IssueModes,
  type PackCampaignRef,
} from "../engine/campaign-storage.js";
import { sameToken, tokenOf } from "../engine/campaign-token.js";
import type { CampaignStamp, OnlineCopyMark } from "./campaign-stamp.js";
import {
  seatDecksOf,
  seatDeckSourceKnown,
  withCurrentDeckNames,
  withSeatDeckSource,
  withSeatDecksNamed,
  type SeatDeckSource,
} from "./seat-deck-source.js";
import {
  markRewardsLeftOut,
  reconcileRewards,
  rewardsLeftOutSince,
  setRewardIncluded,
} from "../view/campaign-deck-edit-model.js";
import { embeddedDefinitionOf, rememberRunPack } from "./pack-campaigns.js";
import { openRunPacksNow, packsClashingWithRun, poolWithRunPacks, runPacksOf, setOpenRunPacks } from "./run-packs.js";
import { t } from "../i18n/translate.js";

import {
  hasHouseRuleScope,
  houseRulePrintingsOf,
  offRuleCards,
  offRulePrintings,
  scopedHouseRulePack,
  setupHouseRules,
  withoutCutPrintings,
  withoutOffCards,
  withRequiredPacks,
  type PackRuntime,
} from "../packs/pack-runtime.js";
import { deckLiftsForDeck, type DeckLiftSettings } from "@mc/engine";
import { onlyItsPrintings, withSeatDeckLifts } from "../packs/game-packs.js";
import { deckLiftsOf } from "../packs/deck-availability.js";
import { campaignLaunchConfig, campaignPostGameFold } from "../view/campaign-step-model.js";
import { easierStartBriefingOf, easierStartIsOn, withEasierStart } from "../view/campaign-easier-start-model.js";
import { setupVariantOn, setupVariantsOffered, withSetupVariant } from "../view/campaign-setup-variant-model.js";
import { BALANCED_CAMPAIGN_ID } from "../view/campaign-balanced-model.js";
import { clearLegacyDeckFreezeOptIn, legacyDeckFreezeOptIn, writeLegacyDeckFreezeOptIn } from "./deck-freeze-choice.js";

/**
 * Setup's own events are not stored with a save, so a card that entered play during setup (an Experimental attachment
 * revealed at setup, MC10 p. 5) is read off the stored baseline instead: every card in play there entered play during
 * setup (issue #1012). One `cardEntersPlay` for each, ahead of the commands' events.
 */
export function enteredPlayAtSetup(initialState: GameState): readonly GameEvent[] {
  return cardsInPlay(initialState).map((instanceId) => ({
    type: "triggerEvent",
    phase: "resolved",
    event: { kind: "cardEntersPlay", instanceId, playerId: initialState.instances[instanceId]?.controllerId ?? null },
  }));
}

/** What `heroPacksOf` reads of a seat: its deck's identity, aspects and cards. */
type HeroPackSeat = { readonly deck: Pick<Deck, "identityCardId" | "aspects" | "cards" | "identityPrinting"> };

/** The `heroPacks` a log the runner returned still carries (it spreads the whole record), or undefined. */
const heroPacksCarriedBy = (log: object): readonly PackRuntime[] | undefined =>
  (log as { readonly heroPacks?: readonly PackRuntime[] }).heroPacks;

/**
 * Every campaign box's `@mc/content` record this client knows, by `Campaign.id`. A box is playable only when
 * `@mc/cards` also ships its `CampaignDefinition` (`campaignDefinitionOf`); a record without one is listed as
 * sealed rather than hidden.
 */
export const CAMPAIGN_RECORDS: Readonly<Record<string, Campaign>> = Object.fromEntries(
  CONTENT_CAMPAIGNS.map((campaign) => [campaign.id as string, campaign]),
);

/**
 * The printing a precon seat gets from the run's house rules (issue #1443): the first rule whose pack derived a printing
 * of its identity. A seat with a deck of its own, or a printing already, is never changed.
 */
function rulePrintingFor(seat: CampaignSeatChoice, rulePacks: readonly PackRuntime[]): CardId | undefined {
  if (seat.deck.source.kind !== "precon" || seat.deck.identityPrinting !== undefined) return undefined;
  for (const pack of rulePacks) {
    const found = houseRulePrintingsOf(pack).find((printing) => printing.identityCardId === seat.identityCardId);
    if (found) return found.id;
  }
  return undefined;
}

/** A new campaign's seat: the identity locked for the campaign, and the campaign's own copy of a deck. */
export interface CampaignSeatChoice {
  readonly identityCardId: CardId;
  readonly deck: Deck;
}

export interface StartCampaignInput {
  readonly campaignId: string;
  readonly seats: readonly CampaignSeatChoice[];
  /** The Expert Campaign modifier (MC10 p. 17), stored as `modes.campaign.expertCampaign`. */
  readonly expertCampaign?: boolean;
  /**
   * The Balanced house rule (issue #609), chosen once at signing: stored as `modes.campaign.balanced`, with its toggles
   * seeded as hidden log fields. Absent for Normal; a run without it reads as Normal, so older runs need no migration.
   */
  readonly balanced?: { readonly toggles: readonly GmwBalancedToggleId[] };
  readonly poolVersion: string;
  readonly seed: number;
  /** The table rules this run plays under, stored with it (`CampaignRecord.tableRules`). Absent when none is on. */
  readonly tableRules?: TableRules;
  /**
   * The house rules this run is signed with (pack ids), locked for the whole campaign (`CampaignRecord.houseRules`).
   * Only rules installed and loaded now are kept, each embedded with what it requires. Absent or empty: none.
   */
  readonly houseRules?: readonly string[];
}

/** A step that finished, with the record as now stored, or the one question still blocking it. */
export type CampaignStepResult =
  | { readonly kind: "done"; readonly record: CampaignRecord }
  | { readonly kind: "pending"; readonly choice: CampaignPendingChoice };

export interface CampaignServiceOptions {
  readonly storage: CampaignStorage;
  /** Card pool every `campaignSet`/`collection`/`ownDeck` choice draws from; a function when it follows the loaded packs. */
  readonly campaignDeps: CampaignDeps | (() => CampaignDeps);
  /** The engine deps a finished game is replayed and read with. */
  /** The deps a finished game replays with; a function when they depend on the game on the table. */
  readonly engineDeps: EngineDeps | (() => EngineDeps);
  /** Epoch ms. Injected so tests are deterministic; the engine itself never reads a clock. */
  readonly now?: () => number;
  /** A fresh id for a new campaign. */
  readonly newId?: () => string;
  /** The name of this device's saved deck of that id, if it has one: which seats' decks are its player's, and their names. */
  readonly deckName?: (deckId: string) => Promise<string | undefined>;
  /** Whether a deck id is a precon's, for a deck an online edit names by its id alone (`SeatDeckSource.shared`). */
  readonly isPrecon?: (deckId: string) => boolean;
  readonly definitionOf?: (campaignId: string) => CampaignDefinition | undefined;
  /**
   * The content record of a campaign the base game does not ship (a loaded pack's campaign, docs/custom-content-packs.md
   * §11.10): its name for the shelf. The base game's boxes are always looked up in `CAMPAIGN_RECORDS` first.
   */
  readonly contentOf?: (campaignId: string) => Campaign | undefined;
  /**
   * The pack a new run of this campaign belongs to, with the definition to keep (`CampaignRecord.pack`): set for a pack
   * campaign, undefined for a base box. The run keeps it, so updating or removing the pack never changes it.
   */
  readonly packOf?: (campaignId: string) => PackCampaignRef | undefined;
  /**
   * The custom packs a new run's signed decks draw on, with what they require (`heroPacksForSeats` over the loaded
   * packs, #978): copied into the run as `CampaignRecord.heroPacks`. Default: none (a base-cards-only build or test).
   */
  readonly heroPacksOf?: (seats: readonly HeroPackSeat[]) => readonly PackRuntime[];
  /** The installed packs now (`loadedPacks`), to keep a run's choices off packs that clash with its copies. Default: none. */
  readonly installedPacks?: () => readonly PackRuntime[];
  /**
   * A pack's setting values as the player has them now, read once when a run is signed: a house rule's
   * `houseRuleScope` checklist cuts the copies the run carries (`scopedHouseRulePack`). Default: every option at its
   * declared default.
   */
  readonly settingValuesOf?: (pack: PackRuntime) => Readonly<Record<string, unknown>>;
  /**
   * Where the run's games are kept, through the engine that owns them (`SessionStore.listSaves` / `retireSave`). When
   * given, starting a run over also retires that run's in-progress game, so it doesn't linger in the title's
   * "In-progress games" list (#276).
   */
  readonly games?: CampaignGames;
}

/** What `CampaignService.replaceCopy` came to: the storage's verdict, or a refusal of the incoming record before it was asked. */
export type ReplaceCopyResult =
  | ReplaceCopyOutcome
  | { readonly status: "refused"; readonly reason: "invalid" | "too-big" };

/** What `CampaignService.replaceRun` came to: the storage's verdict, or a refusal of the incoming record before it was asked. */
export type ReplaceRunResult =
  | ReplaceRunOutcome
  | { readonly status: "refused"; readonly reason: "invalid" | "too-big" };

export interface CampaignGames {
  list(): Promise<readonly SaveMeta[]>;
  retire(gameId: string): Promise<void>;
}

/**
 * `record` as it stood before its composed-but-unplayed attempt: the snapshot the attempt was composed from (seats, shared and hidden records,
 * position, RNG), minus the attempt. Pure. `discardAttempt` writes exactly this, and every screen that only wants to *look* past an attempt
 * (the Cover, the Frozen deck, Deck edit's decision) reads it through `viewWithoutAttempt`, so the two can never drift apart.
 */
export function rolledBackRecord(record: CampaignRecord): CampaignRecord {
  const { attempt, ...rest } = record;
  const before = attempt!.logBefore;
  return {
    ...rest,
    seats: withRemovedCardsOutOfDecks({ seats: before.seats, removedFromCampaign: record.removedFromCampaign }).seats,
    shared: before.shared,
    hidden: before.hidden,
    // RRG 1.8 p. 29: a removal outlives even a retry, so it outlives an attempt that was never played.
    removedFromCampaign: record.removedFromCampaign,
    position: before.position,
    rng: before.rng,
  };
}

/** What a run carries for every pack check: its own and its heroes' packs (`runPacksOf`) plus its locked house-rule packs. */
function carriedPacksOf(record: Pick<CampaignRecord, "pack" | "heroPacks" | "houseRulePacks">): readonly PackRuntime[] {
  const own = runPacksOf(record);
  const rules = record.houseRulePacks ?? [];
  if (rules.length === 0) return own;
  const ids = new Set(own.map((pack) => pack.id));
  return [...own, ...rules.filter((pack) => !ids.has(pack.id))];
}

export class CampaignService {
  readonly storage: CampaignStorage;
  readonly #campaignDeps: () => CampaignDeps;
  readonly #contentOf: (campaignId: string) => Campaign | undefined;
  readonly #packOf: (campaignId: string) => PackCampaignRef | undefined;
  readonly #heroPacksOf: (seats: readonly HeroPackSeat[]) => readonly PackRuntime[];
  readonly #installedPacks: () => readonly PackRuntime[];
  readonly #settingValuesOf: (pack: PackRuntime) => Readonly<Record<string, unknown>> | undefined;
  readonly #engineDeps: () => EngineDeps;
  readonly #now: () => number;
  readonly #newId: () => string;
  readonly #deckName: (deckId: string) => Promise<string | undefined>;
  readonly #isPrecon: (deckId: string) => boolean;
  readonly #definitionOf: (campaignId: string) => CampaignDefinition | undefined;
  readonly #games: CampaignGames | undefined;
  /**
   * The finished game's replay, once per save (issue #448): Aftermath folds again for every answer it sends, and
   * replaying a whole game from its first command each time left a phone on a black screen for seconds. A
   * `SavedGame` here is a snapshot of a finished game: a caller that dispatches more commands takes a new `save()`.
   */
  readonly #replays = new WeakMap<SavedGame, { readonly state: GameState; readonly events: readonly GameEvent[] }>();

  constructor(options: CampaignServiceOptions) {
    this.storage = options.storage;
    const campaignDeps = options.campaignDeps;
    this.#campaignDeps = typeof campaignDeps === "function" ? campaignDeps : () => campaignDeps;
    this.#contentOf = (campaignId) => CAMPAIGN_RECORDS[campaignId] ?? options.contentOf?.(campaignId);
    this.#packOf = options.packOf ?? (() => undefined);
    this.#heroPacksOf = options.heroPacksOf ?? (() => []);
    this.#installedPacks = options.installedPacks ?? (() => []);
    this.#settingValuesOf = options.settingValuesOf ?? (() => undefined);
    const deps = options.engineDeps;
    this.#engineDeps = typeof deps === "function" ? deps : () => deps;
    this.#now = options.now ?? Date.now;
    this.#deckName = options.deckName ?? (async () => undefined);
    this.#isPrecon = options.isPrecon ?? (() => false);
    this.#newId =
      options.newId ?? (() => `campaign-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
    this.#definitionOf = options.definitionOf ?? campaignDefinitionOf;
    this.#games = options.games;
  }

  /** Marks the record's in-progress attempt game(s) abandoned. A storage failure leaves them active (harmless). */
  async #retireAttemptGames(record: CampaignRecord): Promise<boolean> {
    const games = this.#games;
    if (!games || !record.attempt) return true;
    try {
      for (const save of activeAttemptGamesOf(record, await games.list())) await games.retire(save.id);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The definition a run plays by: the one in the pack content a pack campaign's run carries (`CampaignRecord.pack`)
   * before anything installed, so updating or removing the pack never changes a run in progress; otherwise the build's own.
   */
  definitionFor(record: Pick<CampaignLog, "campaignId"> & { readonly pack?: PackCampaignRef }): CampaignDefinition {
    const definition =
      (record.pack ? embeddedDefinitionOf(record.pack, record.campaignId as string) : undefined) ??
      this.#definitionOf(record.campaignId as string);
    if (!definition) throw new Error(`this build has no campaign definition for "${record.campaignId as string}"`);
    return definition;
  }

  /** Signs the roster: a fresh log positioned on the first issue, stored. Nothing is composed yet. */
  async start(input: StartCampaignInput): Promise<CampaignRecord> {
    const content = this.#contentOf(input.campaignId);
    const definition = this.#definitionOf(input.campaignId);
    const pack = CAMPAIGN_RECORDS[input.campaignId] ? undefined : this.#packOf(input.campaignId);
    if (!content || !definition) throw new Error(`campaign "${input.campaignId}" is not playable in this build`);
    const ownIds = new Set((pack?.packs ?? []).map((runtime) => runtime.id));
    const { houseRules, houseRulePacks } = this.#houseRulesOf(input.houseRules);
    // The run's copy of a house rule is cut to the identities its checklist leaves on (issue #1443), read once now; a
    // seat whose deck stored the printing of a switched-off one plays the printed identity.
    const scopedOf = (runtime: PackRuntime): PackRuntime =>
      scopedHouseRulePack(runtime, hasHouseRuleScope(runtime) ? this.#settingValuesOf(runtime) : undefined);
    const cutPrintings = offRulePrintings(this.#installedPacks(), (pack) => this.#settingValuesOf(pack));
    // A seat whose deck stored a cut printing plays the printed identity, and carries no rule pack for it.
    const seats = input.seats.map((seat) => {
      const { identityPrinting, ...rest } = seat.deck;
      return identityPrinting !== undefined && cutPrintings.has(identityPrinting as string)
        ? { ...seat, deck: rest as Deck }
        : seat;
    });
    // A house-rule pack carried only for a seat's printing (its rule off for the run) applies nothing pool-wide.
    const heroPacks = this.#heroPacksOf(seats)
      .filter((runtime) => !ownIds.has(runtime.id))
      .map((runtime) => {
        const copy = scopedOf(runtime);
        return houseRules.includes(runtime.id) ? copy : onlyItsPrintings(copy);
      });
    // One choice for both halves: the mode gates between-game steps, the seeded fields the rules in a game.
    const balanced = input.campaignId === BALANCED_CAMPAIGN_ID ? input.balanced : undefined;
    // Expert campaign is a modification of *campaign* mode (`CampaignModeRef.expertCampaign`), which is where
    // `matchesModes` reads it — never a top-level `PlayModes` key.
    const modes: PlayModes = {
      campaign: {
        campaignId: definition.campaignId,
        ...(input.expertCampaign ? { expertCampaign: true as const } : {}),
        ...(balanced ? { balanced: true as const } : {}),
      },
    };
    const log = createCampaignLog(definition, {
      id: this.#newId(),
      seats: seats.map((seat, index) => {
        const printing = seat.deck.identityPrinting ?? rulePrintingFor(seat, houseRulePacks);
        return {
          seatNumber: index + 1,
          identityCardId: seat.identityCardId,
          // The campaign's own copy (design Q5): only the contents. Which deck it came from is `seatDecks`, for the stats.
          deck: { identityCardId: seat.deck.identityCardId, aspects: seat.deck.aspects, cards: seat.deck.cards },
          // The deck's identity printing (issue #1186) is the seat's for the whole campaign, like its identity.
          ...(printing !== undefined ? { identityPrinting: printing } : {}),
        };
      }),
      modes,
      ...(balanced ? { hiddenFields: gmwBalancedHiddenFields({ enabled: true, toggles: balanced.toggles }) } : {}),
      poolVersion: input.poolVersion,
      seed: input.seed,
    });
    const at = this.#now();
    const record: CampaignRecord = {
      ...log,
      recordSchema: CAMPAIGN_STORAGE_SCHEMA,
      name: content.name,
      box: content.boxCode,
      createdAt: at,
      updatedAt: at,
      ...(input.tableRules ? { tableRules: input.tableRules } : {}),
      ...(houseRules.length > 0 ? { houseRules, houseRulePacks } : {}),
      ...(pack ? { pack } : {}),
      ...(heroPacks.length > 0 ? { heroPacks } : {}),
      seatDecks: seatDecksOf(seats.map((seat) => seat.deck)),
    };
    const stored = await this.storage.create(record);
    if (pack) rememberRunPack(pack, input.campaignId);
    setOpenRunPacks(carriedPacksOf(stored));
    return stored;
  }

  /**
   * The rules a new run keeps from the ids asked for: only an installed, loaded house rule (`setupHouseRules`), each
   * with the packs it requires, copied in now (`CampaignRecord.houseRulePacks`). Ids in the order asked, each once.
   */
  #houseRulesOf(ids: readonly string[] | undefined): {
    readonly houseRules: readonly string[];
    readonly houseRulePacks: readonly PackRuntime[];
  } {
    if (!ids || ids.length === 0) return { houseRules: [], houseRulePacks: [] };
    const installed = this.#installedPacks();
    const rules = setupHouseRules(installed);
    const kept = [...new Set(ids)].filter((id) => rules.some((rule) => rule.id === id));
    // Each rule cut to its checklist's switched-on identities, after its required packs are added (they come from the
    // installed list); a rule with nothing left on plays as off.
    const cut = withRequiredPacks(
      rules.filter((rule) => kept.includes(rule.id)),
      installed,
    ).map((pack) => scopedHouseRulePack(pack, hasHouseRuleScope(pack) ? this.#settingValuesOf(pack) : undefined));
    const empty = new Set(
      cut
        .filter((pack) => kept.includes(pack.id) && (pack.houseRule?.traitAdditions?.length ?? 0) === 0)
        .map((pack) => pack.id),
    );
    return {
      houseRules: kept.filter((id) => !empty.has(id)),
      houseRulePacks: cut.filter((pack) => !empty.has(pack.id)),
    };
  }

  /**
   * The stored run, with any card RRG 1.8 p. 29 removed already out of its seats' decks. The runner drops removed
   * cards itself after every game; this covers a run saved before it did, so the deck screen never asks a player
   * to take one out by hand. It is written back the next time the record is.
   */
  async load(id: string): Promise<CampaignRecord | null> {
    const record = await this.storage.load(id);
    if (record?.pack) rememberRunPack(record.pack, record.campaignId as string);
    if (record) setOpenRunPacks(carriedPacksOf(record));
    if (!record) return null;
    return withCurrentDeckNames(withRemovedCardsOutOfDecks(record), this.#deckName);
  }

  /**
   * The card pool a run's choices draw from: the build's, with the pack content the run carries (its campaign's and its
   * heroes', `runPacksOf`) swapped in (`poolWithRunPacks`): the run's own copies win over an installed version, and a
   * removed pack's cards are still there for a run that needs them.
   */
  #depsFor(record: Pick<CampaignRecord, "pack" | "heroPacks" | "houseRulePacks">): CampaignDeps {
    const base = this.#campaignDeps();
    const packs = carriedPacksOf(record);
    if (packs.length === 0) return base;
    const pool = Array.isArray(base.pool) ? base.pool : Object.values(base.pool);
    // A choice never offers a card of an installed pack that clashes with the run's copies, so no reward copies one in.
    return { ...base, pool: poolWithRunPacks(pool, packs, packsClashingWithRun(this.#installedPacks(), packs)) };
  }

  /**
   * Composes the next issue (its between-games setup instructions), answering choices from `answers`. Returns the
   * next unanswered choice without writing anything, or stores the composed record (`record.attempt` set). A record
   * that already holds a composed attempt is returned as-is: composing is idempotent from the caller's side.
   */
  async compose(record: CampaignRecord, answers: readonly CampaignChoiceAnswer[] = []): Promise<CampaignStepResult> {
    this.#assertWritable(record);
    if (record.attempt) return { kind: "done", record };
    const definition = this.definitionFor(record);
    const modes = { ...record.modes, ...record.issueModes };
    const result = resolveBetweenGames(definition, record, this.#depsFor(record), modes, answers);
    if (result.kind === "pending") return result;
    return { kind: "done", record: await this.#put(record, result.value) };
  }

  /**
   * The conditional forward write: stores `next` only if the run is still the revision `base` was read at, in one storage
   * transaction (`CampaignStorage.putIfRevision`). A write derived from an earlier read (a deck edit's first write) uses this so
   * it can never overwrite a newer one, an abandon included. `ok` carries the record as stored (its revision advanced); a
   * `conflict` carries the run as it is now (null: gone), and nothing was written.
   */
  async putIfUnchanged(base: CampaignRecord, next: CampaignRecord): Promise<PutOutcome> {
    this.#assertWritable(base);
    return this.storage.putIfRevision({ ...next, updatedAt: this.#now() }, tokenOf(base));
  }

  /**
   * Puts `before` back only if the stored run is still exactly what `applied` wrote: a compare-and-set on the REVISION (the
   * storage advances it on every write, status changes and rollbacks included), so a superseded operation's compensation can
   * never overwrite a newer update, a status-only update, or a write sharing its timestamp. The comparison and the write are one
   * storage transaction. Answers whether it restored; `false` is a conflict (the newer record is left as it is) that the caller
   * reports as a compensation error. `applied` is the record the step's write returned (its revision is what is compared).
   */
  async restoreIfUnchanged(before: CampaignRecord, applied: CampaignRecord): Promise<boolean> {
    this.#assertWritable(applied);
    const outcome = await this.storage.putIfRevision(before, tokenOf(applied));
    return outcome.status === "ok";
  }

  /**
   * Throws away a composed-but-unplayed attempt so the issue can be composed again — the Briefing's "change my
   * answer" and the deck-edit round trip. Restores the snapshot the attempt was composed from, so a `random` draw
   * re-runs from the same RNG state and reproduces itself.
   */
  async discardAttempt(record: CampaignRecord): Promise<CampaignRecord> {
    this.#assertWritable(record);
    if (!record.attempt) return record;
    return this.#put(record, this.#rolledBack(record), { composedAgain: true });
  }

  /** The log of `record` as it stood before its composed attempt (the snapshot the attempt was composed from); pure. */
  #rolledBack(record: CampaignRecord): CampaignLog {
    return rolledBackRecord(record);
  }

  /**
   * What composing the next issue would ask, read-only: the next unanswered choice, or null when the issue composes without
   * one. Nothing is written and `record` is not touched: a composed attempt is looked past in memory (as `discardAttempt`
   * would roll it back), and the answers and RNG the stored record holds stay as they are. A screen that only wants to know
   * what the next question is (the Cover's Market button) uses this, never `compose` / `discardAttempt`.
   */
  async previewNextChoice(record: CampaignRecord): Promise<CampaignPendingChoice | null> {
    const base = record.attempt ? (this.#rolledBack(record) as CampaignRecord) : record;
    const definition = this.definitionFor(base);
    const modes = { ...base.modes, ...base.issueModes };
    const result = resolveBetweenGames(definition, base, this.#depsFor(base), modes, []);
    return result.kind === "pending" ? result.choice : null;
  }

  /**
   * Throws away a composed-but-unplayed issue that still deals a card removed from the campaign (RRG 1.8 p. 29) — one
   * composed before removals left decks on their own, which would otherwise put a spent Setup card back into play —
   * so the Briefing composes it again from the cleaned decks. Any other record comes back as it is.
   */
  async discardStaleAttempt(record: CampaignRecord): Promise<CampaignRecord> {
    this.#assertWritable(record);
    const seats = record.attempt?.input.seats;
    if (!seats) return record;
    const gone = removedCardIdsOf(record.removedFromCampaign);
    const stale = seats.some((seat) =>
      [...seat.deck, ...seat.grantedCardIds].some((cardId) => gone.has(cardId as string)),
    );
    return stale ? this.discardAttempt(record) : record;
  }

  /**
   * The `SessionConfig` that starts the composed issue through the ordinary host path.
   *
   * `mine` says which campaign seats this device plays (`campaignSeatsHeldHere`; every seat offline). After a host
   * migration the new host's copy of the run carries the guests' `seatLifts` with it (the copy is the whole record), and
   * `mine` is read from the room's seats as they are then: the new host's own seat reads this device's setting, and a seat
   * whose holder is another player with no entry plays with none, never with the new host's lifts.
   */
  launchConfig(record: CampaignRecord, mine: (seatNumber: number) => boolean = () => true): SessionConfig {
    const config = withSetupVariant(
      withEasierStart(campaignLaunchConfig(this.definitionFor(record), record), record),
      record,
    );
    // A run's game carries the run's own pack content (its campaign's and its heroes'), never what is installed now
    // (`withLoadedPacks` keeps it), so updating or removing a pack never changes a run in progress.
    const packs = carriedPacksOf(record);
    const missing = offRulePrintings(this.#installedPacks(), (pack) => this.#settingValuesOf(pack), packs);
    // A card a checklist switches off (the host's values now) is left out of every seat's deck as it is dealt (#1443).
    const dealt = withoutOffCards(
      withoutCutPrintings(config.players, missing),
      offRuleCards(this.#installedPacks(), (pack) => this.#settingValuesOf(pack)),
      () => undefined,
    );
    // Each seat records the player's own deck builder lifts for its deck (issue #1443 §1), so a non-Fantastic Four hero
    // can play a card its pack's setting opened up; the run's later games read the setting as it is at each launch.
    // A seat this device holds reads the player's live setting; an online guest's seat plays with the lifts its own device
    // sent and the host accepted (`record.seatLifts`), or none: the host's setting is never put on another player's seat.
    const recorded = dealt.map((seat, index) => {
      const number = record.seats[index]?.seatNumber;
      if (number === undefined || seat.deckLifts !== undefined) return seat;
      // A seat this device holds plays under its player's live setting, even when a recorded entry exists (a guest who
      // became host): each player's availability is their own setting.
      if (mine(number)) return seat;
      const own = record.seatLifts?.[String(number)];
      const cut = "deck" in seat ? deckLiftsForDeck(own, seat.deck) : undefined;
      return { ...seat, deckLifts: cut ?? {} };
    });
    const lifted = withSeatDeckLifts(
      recorded,
      deckLiftsOf(this.#installedPacks(), (pack) => this.#settingValuesOf(pack)),
      () => undefined,
    );
    const players = withSeatDecksNamed(lifted, record, mine);
    const withPacks = packs.length > 0 ? { ...config, players, packs } : { ...config, players };
    // The run's locked house rules: their packs ride with the run's own (the run's copy wins by id), and `houseRules`
    // names them so the game is recorded as played with them (the mod achievements playedHouseRule, wonHouseRule and
    // wonLostTraits, and the tracker export, read it, as for a single game).
    const rules = record.houseRules ?? [];
    const withRules = rules.length > 0 ? { ...withPacks, houseRules: rules } : withPacks;
    return record.tableRules ? { ...withRules, tableRules: record.tableRules } : withRules;
  }

  /**
   * Switches Apocalypse's easier start on or off for the composed issue (the Briefing's toggle; off by default). Refused
   * unless the composed issue offers it (Apocalypse, standard mode), so a stale tap changes nothing. Stored on the
   * record for this node only, kept through a deck edit and dropped when the game is folded.
   */
  async setEasierStart(record: CampaignRecord, on: boolean): Promise<CampaignRecord> {
    this.#assertWritable(record);
    const attempt = record.attempt;
    if (!attempt) throw new Error("compose the issue before choosing its start");
    const offered = easierStartBriefingOf(record, campaignLaunchConfig(this.definitionFor(record), record));
    if (!offered) throw new Error(`issue "${attempt.nodeId}" does not offer an easier start`);
    if (easierStartIsOn(record) === on) return record;
    const { easierStartNodeId: _off, ...rest } = record;
    const next: CampaignRecord = {
      ...rest,
      ...(on ? { easierStartNodeId: attempt.nodeId } : {}),
    };
    // Written against the revision the caller read, as the setup variant is (`setSetupVariant`).
    const outcome = await this.putIfUnchanged(record, next);
    if (outcome.status === "conflict")
      throw new Error("the run changed since the Briefing read it; nothing was written");
    return outcome.record;
  }

  /**
   * Switches a pack scenario's setup variant (Doom Mode, #1194) on for the composed issue, or off with `null` (the Briefing's
   * toggle; off by default). Refused unless the composed issue offers that variant, so a stale tap changes nothing. Stored on
   * the record for this node only, kept through a deck edit or a mode change and dropped when the game is folded.
   */
  async setSetupVariant(record: CampaignRecord, id: string | null): Promise<CampaignRecord> {
    this.#assertWritable(record);
    const attempt = record.attempt;
    if (!attempt) throw new Error("compose the issue before choosing its setup");
    if (id !== null) {
      const config = campaignLaunchConfig(this.definitionFor(record), record);
      if (!setupVariantsOffered(record, config).some((variant) => variant.id === id))
        throw new Error(`issue "${attempt.nodeId}" does not offer the setup variant "${id}"`);
    }
    if (setupVariantOn(record) === id) return record;
    const { setupVariant: _off, ...rest } = record;
    const next: CampaignRecord = {
      ...rest,
      ...(id !== null ? { setupVariant: { nodeId: attempt.nodeId, id } } : {}),
    };
    // Written against the revision the caller read, so a stale Briefing never puts back an older run (a deck edit, a
    // game result, an abandon).
    const outcome = await this.putIfUnchanged(record, next);
    if (outcome.status === "conflict")
      throw new Error("the run changed since the Briefing read it; nothing was written");
    return outcome.record;
  }

  /**
   * Sets the modes the composed issue is played under (the Briefing's choice) and throws the attempt away, so the Briefing
   * composes it again under them: a mode can change what the issue's setup instructions do.
   */
  async setIssueModes(record: CampaignRecord, modes: IssueModes): Promise<CampaignRecord> {
    this.#assertWritable(record);
    const { issueModes: _old, ...rest } = await this.discardAttempt(record);
    const next: CampaignRecord = {
      ...rest,
      ...(Object.keys(modes).length > 0 ? { issueModes: modes } : {}),
      updatedAt: this.#now(),
    };
    return this.storage.put(next);
  }

  /**
   * Folds a finished game back into the campaign. The events are replayed from the save's own baseline and command
   * log (`EngineHost.save()`), never from what the Board happened to animate, so a game resumed after a refresh
   * folds exactly like one played start to finish.
   */
  async fold(
    record: CampaignRecord,
    saved: SavedGame,
    answers: readonly CampaignChoiceAnswer[] = [],
    gameId: string | null = null,
    adjusted = false,
  ): Promise<CampaignStepResult> {
    let replayed = this.#replays.get(saved);
    if (!replayed) {
      const result = applyCommands(saved.initialState, saved.commands, this.#engineDeps());
      if (!result.ok) throw new Error(`the finished game no longer replays: ${result.error.message}`);
      replayed = { state: result.state, events: [...enteredPlayAtSetup(saved.initialState), ...result.events] };
      this.#replays.set(saved, replayed);
    }
    return this.foldState(record, replayed.state, replayed.events, answers, gameId, adjusted);
  }

  /** `fold` for a caller that already has the final state and the whole event stream. */
  async foldState(
    record: CampaignRecord,
    finalState: GameState,
    events: readonly GameEvent[],
    answers: readonly CampaignChoiceAnswer[] = [],
    gameId: string | null = null,
    adjusted = false,
  ): Promise<CampaignStepResult> {
    this.#assertWritable(record);
    const definition = this.definitionFor(record);
    const result = campaignPostGameFold(
      definition,
      record,
      finalState,
      events,
      { at: this.#now(), gameId },
      this.#depsFor(record),
      this.#engineDeps(),
      answers,
    );
    if (result.kind === "pending") return result;
    // An adjusted game (Manual adjust, or an Undo past a reveal; issue #791) marks the run for good: it plays on, but
    // its completion earns no unlocks, achievements or Extras (`CampaignRecord.adjusted`).
    return { kind: "done", record: await this.#put(record, result.value, { adjusted }) };
  }

  /**
   * The stored campaign a campaign game belongs to: the most recently played active record of that box whose
   * composed attempt is that node. `CampaignGameInput` carries the box's id and the node, not the log's own id,
   * so this is how Game over (or a resumed game) finds its way back.
   */
  async recordForGame(input: Pick<CampaignGameInput, "campaignId" | "nodeId">): Promise<CampaignRecord | null> {
    for (const summary of await this.storage.list()) {
      if (summary.status !== "active" || summary.campaignId !== input.campaignId) continue;
      const record = await this.storage.load(summary.id);
      if (record?.attempt?.nodeId === input.nodeId) return record;
    }
    return null;
  }

  /** The run whose log has `gameId` as its latest game, lost at this issue; its campaign may be lost with it. */
  async recordOfLostGame(
    input: Pick<CampaignGameInput, "campaignId" | "nodeId">,
    gameId: string,
  ): Promise<CampaignRecord | null> {
    for (const summary of await this.storage.list()) {
      if (summary.campaignId !== input.campaignId) continue;
      const record = await this.storage.load(summary.id);
      const last = record?.history.at(-1);
      if (last?.gameId === gameId && last.nodeId === input.nodeId && last.outcome === "lost") return record;
    }
    return null;
  }

  /**
   * Between issues a seat may change aspects and deck contents, never the identity (MC10 p. 3). The caller has
   * already validated `deck` with `campaign-deck-edit-model.ts`; this refuses only what would corrupt the log — an
   * identity change, or editing while an issue is composed (discard the attempt first, so its snapshot is not stale).
   * A reward the edit took out of the list is marked left out (`reconcileRewards`; MC45 p. 24, "They may include"), so
   * the log never names a granted copy the deck does not hold.
   */
  async setSeatDeck(
    record: CampaignRecord,
    seatNumber: number,
    deck: Deck,
    /** The builder's grants: a reward they leave out stays out, though `deck` holds an own copy of its title (issue #1150). */
    draftGrants: readonly CampaignGrant[] = [],
    /** An online guest's accepted lifts for this seat (`CampaignRecord.seatLifts`); `{}` records none, absent leaves the entry. */
    deckLifts?: DeckLiftSettings,
    /**
     * The deck put in place of the seat's (`CampaignRecord.seatDecks`), null for one with no id; absent for an edit, which
     * is still the seat's deck.
     */
    source?: SeatDeckSource | null,
  ): Promise<CampaignRecord> {
    this.#assertWritable(record);
    if (record.attempt) throw new Error("discard the composed issue before editing a deck");
    const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
    if (!seat) throw new Error(`campaign ${record.id} has no seat ${seatNumber}`);
    if (deck.identityCardId !== seat.identityCardId) throw new Error("a campaign identity is locked (MC10 p. 3)");
    const clash = this.#packVersionClash(record, deck);
    if (clash) throw new Error(t("campaign.deck.packVersionClash", clash));
    return this.#put(record, {
      ...withSeatDeckSource(
        withSeatLifts(record, seatNumber, deckLifts),
        seatNumber,
        seatDeckSourceKnown(source, this.#isPrecon),
      ),
      seats: record.seats.map((candidate) =>
        candidate.seatNumber === seatNumber
          ? {
              ...candidate,
              deck: { identityCardId: deck.identityCardId, aspects: deck.aspects, cards: deck.cards },
              grants: reconcileRewards(
                deck,
                markRewardsLeftOut(candidate.grants, rewardsLeftOutSince(candidate.grants, draftGrants)),
              ),
            }
          : candidate,
      ),
    });
  }

  /**
   * A seat takes a hero switch the campaign offered it (`CampaignOp offerHeroSwitch`, "a player may switch their hero
   * with Namor for the rest of the campaign"): the seat plays the offered identity with `deck`, which the caller has
   * already validated as that hero's. Its per-seat fields belong to the old hero and are cleared by the engine
   * (`switchSeatHero`), which keeps the rewards the offer's `keepGrants` says follow the seat; the hero's pack is copied
   * into the run like any other pack a deck needs (#978). Refused while an issue is composed, as `setSeatDeck` is.
   * Written against the revision the caller read (`putIfUnchanged`), so a switch made from a stale read never overwrites
   * a newer run or brings back a deleted one: the caller reloads and asks again.
   */
  async switchSeatHero(
    record: CampaignRecord,
    seatNumber: number,
    deck: Deck,
    deckLifts?: DeckLiftSettings,
    /** The deck the new hero plays, or null for one built for the switch: never the old hero's. */
    source: SeatDeckSource | null = null,
  ): Promise<CampaignRecord> {
    this.#assertWritable(record);
    if (record.attempt) throw new Error("discard the composed issue before switching a hero");
    const clash = this.#packVersionClash(record, deck);
    if (clash) throw new Error(t("campaign.deck.packVersionClash", clash));
    const switched = switchSeatHero(
      this.definitionFor(record),
      record,
      seatNumber,
      {
        identityCardId: deck.identityCardId,
        aspects: deck.aspects,
        cards: deck.cards,
        ...(deck.identityPrinting !== undefined ? { identityPrinting: deck.identityPrinting } : {}),
      },
      this.#depsFor(record).pool,
    );
    // Building the record sets the open run's packs (`#heroPacksAfter`); a refused write puts them back as they were.
    const openPacks = openRunPacksNow();
    const outcome = await this.putIfUnchanged(
      record,
      withSeatDeckSource(
        withSeatLifts(this.#nextRecord(record, switched, {}), seatNumber, deckLifts),
        seatNumber,
        seatDeckSourceKnown(source, this.#isPrecon),
      ),
    );
    if (outcome.status === "conflict") {
      setOpenRunPacks(openPacks);
      throw new Error("the run changed since the hero switch was offered; nothing was written");
    }
    return outcome.record;
  }

  /**
   * Puts a reward the seat chose into its deck, or leaves it out, for the games to come (MC45 p. 24: "They may
   * include 1 copy of that card in their deck for the rest of the campaign"; owner decision, 2026-10-08). The grant
   * stays in the log either way. Refused while an issue is composed, as `setSeatDeck` is.
   */
  async setSeatRewardIncluded(
    record: CampaignRecord,
    seatNumber: number,
    cardId: CardId,
    included: boolean,
  ): Promise<CampaignRecord> {
    this.#assertWritable(record);
    if (record.attempt) throw new Error("discard the composed issue before editing a deck");
    const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
    if (!seat) throw new Error(`campaign ${record.id} has no seat ${seatNumber}`);
    const edit = setRewardIncluded(seat.deck, seat.grants, cardId, included);
    if (edit.grants === seat.grants) return record;
    return this.#put(record, {
      ...record,
      seats: record.seats.map((candidate) =>
        candidate.seatNumber === seatNumber ? { ...candidate, deck: edit.deck, grants: edit.grants } : candidate,
      ),
    });
  }

  /**
   * "Start over": the run is kept on the shelf as abandoned, never deleted; its game in progress is retired too. The status is
   * written FIRST (one atomic storage write), and only then are the games retired, best effort: a failure of the status write
   * retires nothing, and a failure of the retire leaves an abandoned run whose stray game can be retired by
   * `retireAbandonedGames`, never an active run with a retired game. Answers whether every game was retired.
   */
  async abandon(id: string): Promise<{ readonly gamesRetired: boolean }> {
    const record = await this.storage.load(id);
    if (record) this.#assertWritable(record);
    await this.storage.setStatus(id, "abandoned");
    return { gamesRetired: record ? await this.retireAbandonedGames(record) : true };
  }

  /** Retires the in-progress attempt games of an abandoned run: idempotent, and the retry of an `abandon` whose retire failed. */
  async retireAbandonedGames(record: CampaignRecord): Promise<boolean> {
    return this.#retireAttemptGames(record);
  }

  /** Whether this seat has opted into MC27 p. 6's optional Expert Campaign deck freeze. */
  isDeckFreezeOptedIn(record: CampaignRecord, seatNumber: number): boolean {
    return (record.deckFreezeOptIns ?? []).includes(seatNumber);
  }

  /** Records the seat's one-way choice to freeze (MC27 p. 6 never describes an "un-freeze"). Idempotent. */
  async optIntoDeckFreeze(record: CampaignRecord, seatNumber: number): Promise<CampaignRecord> {
    this.#assertWritable(record);
    if (this.isDeckFreezeOptedIn(record, seatNumber)) return record;
    const next: CampaignRecord = {
      ...record,
      deckFreezeOptIns: [...(record.deckFreezeOptIns ?? []), seatNumber],
      updatedAt: this.#now(),
    };
    // Written against the revision the caller read, as the other between-scenario edits are: a stale read never overwrites.
    const outcome = await this.putIfUnchanged(record, next);
    if (outcome.status === "conflict")
      throw new Error("the run changed since the freeze was offered; nothing was written");
    return outcome.record;
  }

  /**
   * One-shot migration for a run saved before the freeze opt-in moved off `localStorage`
   * (`deck-freeze-choice.ts`'s file header): folds in any seat's legacy key this record's own storage doesn't
   * already have recorded, then clears each migrated key so it is never re-read. A record with nothing to migrate
   * (a fresh run, or one already migrated) is returned unchanged and writes nothing.
   */
  async migrateLegacyDeckFreezeOptIn(
    record: CampaignRecord,
    options: { readonly keepLegacy?: boolean } = {},
  ): Promise<CampaignRecord> {
    const toMigrate = record.seats
      .map((seat) => seat.seatNumber)
      .filter(
        (seatNumber) => !this.isDeckFreezeOptedIn(record, seatNumber) && legacyDeckFreezeOptIn(record.id, seatNumber),
      );
    if (toMigrate.length === 0) return record;
    const next: CampaignRecord = {
      ...record,
      deckFreezeOptIns: [...(record.deckFreezeOptIns ?? []), ...toMigrate],
      updatedAt: this.#now(),
    };
    this.#assertWritable(record);
    await this.storage.put(next);
    // `keepLegacy`: the caller will clear the keys itself once what it is doing is committed (`clearMigratedLegacyDeckFreezeOptIns`), so a
    // step it has to undo cannot lose the preference: the run goes back and the key is still there.
    if (!options.keepLegacy) for (const seatNumber of toMigrate) clearLegacyDeckFreezeOptIn(record.id, seatNumber);
    return next;
  }

  /**
   * What opening a deck edit changes in the run, as ONE write (so it is atomic: it happens whole or not at all): a composed attempt is thrown
   * away (`discardAttempt`) and any seat's legacy freeze opt-in is folded into the record (`migrateLegacyDeckFreezeOptIn`), both in the same
   * `storage.put`. The legacy keys are left for the caller to clear once its hand-over is committed (`clearMigratedLegacyDeckFreezeOptIns`).
   * A run with nothing to discard or migrate comes back as it is and writes nothing.
   */
  async beginDeckEdit(record: CampaignRecord): Promise<{ readonly record: CampaignRecord; readonly wrote: boolean }> {
    this.#assertWritable(record);
    const toMigrate = record.seats
      .map((seat) => seat.seatNumber)
      .filter(
        (seatNumber) => !this.isDeckFreezeOptedIn(record, seatNumber) && legacyDeckFreezeOptIn(record.id, seatNumber),
      );
    if (!record.attempt && toMigrate.length === 0) {
      // Nothing to change: nothing is written (and so nothing is compensated later). The input must still be the run as stored, or the
      // caller would build the editor from a record that has moved on: that is a conflict, reloaded by the caller.
      const stored = await this.load(record.id);
      if (!stored || !sameToken(tokenOf(stored), tokenOf(record))) {
        throw new Error("the run changed before the deck edit began; nothing was written");
      }
      return { record, wrote: false };
    }
    const withOptIns: CampaignRecord =
      toMigrate.length > 0
        ? { ...record, deckFreezeOptIns: [...(record.deckFreezeOptIns ?? []), ...toMigrate] }
        : record;
    const next: CampaignRecord = record.attempt
      ? this.#nextRecord(withOptIns, this.#rolledBack(withOptIns), { composedAgain: true })
      : { ...withOptIns, updatedAt: this.#now() };
    // A conditional forward write: if the run changed since the caller read it, nothing is written (and so nothing has to be compensated).
    const outcome = await this.putIfUnchanged(record, next);
    if (outcome.status === "conflict")
      throw new Error("the run changed while the deck edit was beginning; nothing was written");
    return { record: outcome.record, wrote: true };
  }

  /**
   * Puts back the legacy key of every seat that `after` records as opted in but `before` did not (a `beginDeckEdit` undone): the compensation
   * of the migration, so a preference that lived only in the legacy key is never lost to a rollback. Idempotent.
   */
  restoreLegacyDeckFreezeOptIns(before: CampaignRecord, after: CampaignRecord): void {
    for (const seatNumber of after.deckFreezeOptIns ?? []) {
      if (!(before.deckFreezeOptIns ?? []).includes(seatNumber)) writeLegacyDeckFreezeOptIn(before.id, seatNumber);
    }
  }

  /** Clears the legacy keys of every seat the run itself now records as opted in (idempotent): the second half of a `keepLegacy` migration. */
  clearMigratedLegacyDeckFreezeOptIns(record: CampaignRecord): void {
    for (const seatNumber of record.deckFreezeOptIns ?? []) clearLegacyDeckFreezeOptIn(record.id, seatNumber);
  }

  /**
   * A pack this deck would copy into the run that needs a pack the run already keeps at another version (#978): the
   * run's copy stays as it was signed, so the two were never checked together and a game could break. Returns the
   * names and versions for the refusal, or null when the deck adds nothing or everything it adds fits the run's copies.
   */
  #packVersionClash(
    record: Pick<CampaignRecord, "pack" | "heroPacks" | "houseRulePacks">,
    deckOrPack: Deck | PackRuntime,
    wantedNow?: readonly PackRuntime[],
    runPacks: readonly PackRuntime[] = carriedPacksOf(record),
  ): { readonly pack: string; readonly needs: string; readonly kept: string; readonly wanted: string } | null {
    const carried = new Map(runPacks.map((pack) => [pack.id, pack] as const));
    const wanted = wantedNow ?? ("identityCardId" in deckOrPack ? this.#heroPacksOf([{ deck: deckOrPack }]) : []);
    const byId = new Map(wanted.map((pack) => [pack.id, pack] as const));
    const clashing = packsClashingWithRun(wanted, runPacks);
    const candidates = "identityCardId" in deckOrPack ? wanted : [deckOrPack];
    for (const pack of candidates) {
      if (carried.has(pack.id) || !clashing.has(pack.id)) continue;
      // Name the kept pack it needs at another version (directly, or the first one down its chain of requirements).
      for (const queue = [pack], seen = new Set<string>(); queue.length > 0;) {
        const next = queue.shift()!;
        for (const id of next.requires) {
          const kept = carried.get(id);
          const now = byId.get(id);
          if (kept && now && kept.version !== now.version)
            return { pack: pack.name, needs: kept.name, kept: kept.version, wanted: now.version };
          if (now && !seen.has(id)) {
            seen.add(id);
            queue.push(now);
          }
        }
      }
    }
    return null;
  }

  /**
   * The packs a run carries for its seats after a write (#978): the ones it had, plus the installed pack of any custom
   * card a seat's deck now holds that the run doesn't carry yet (a deck edit or a reward with a card from a pack
   * installed after signing). Copied in once, as at signing, so the next game has it and a later update or removal of
   * that pack never changes the run.
   */
  #heroPacksAfter(previous: CampaignRecord, log: CampaignLog): readonly PackRuntime[] {
    const had = heroPacksCarriedBy(log) ?? previous.heroPacks ?? [];
    // The locked house-rule packs are carried too: a deck edit never copies in another version of one, and a pack that
    // needs another version of one is refused below, like any other clash.
    const carriedNow = carriedPacksOf({ ...previous, heroPacks: had });
    const carried = new Set(carriedNow.map((p) => p.id));
    // A seat's grants count too: a reward the player left out of the deck (`setSeatRewardIncluded`) is still the run's,
    // so its pack is copied in now, before an update or removal could take its card away.
    const wanted = this.#heroPacksOf(
      log.seats.map((seat) => ({
        deck: {
          ...seat.deck,
          cards: [...seat.deck.cards, ...(seat.grants ?? []).map((grant) => ({ cardId: grant.cardId, quantity: 1 }))],
          // The pack that prints the seat's identity printing (#1186), which may own none of the deck's cards.
          ...(seat.identityPrinting !== undefined ? { identityPrinting: seat.identityPrinting } : {}),
        },
      })),
    );
    // A card the installed pack has but the run's copy of it lacks (a card added by an update) is in no carried pack, so
    // the next game could not deal it: refused, naming the pack and both versions.
    const cardsOf = (seats: CampaignLog["seats"]) =>
      seats.flatMap((seat) => [
        ...seat.deck.cards.map((entry) => entry.cardId as string),
        ...(seat.grants ?? []).map((grant) => grant.cardId as string),
      ]);
    // Only a card this write adds: one the run already stored (from an older build) is left alone, so composing or
    // recording a finished game never fails over it.
    const stored = new Set(cardsOf(previous.seats));
    const deckCards = new Set(cardsOf(log.seats).filter((cardId) => !stored.has(cardId)));
    for (const pack of wanted) {
      const kept = carriedNow.find((candidate) => candidate.id === pack.id);
      if (!kept || kept === pack) continue;
      const keptCards = new Set(kept.cards.map((card) => card.id as string));
      if (pack.cards.some((card) => deckCards.has(card.id as string) && !keptCards.has(card.id as string)))
        throw new Error(
          t("campaign.deck.packCardMissing", { pack: pack.name, kept: kept.version, wanted: pack.version }),
        );
    }
    const added = wanted.filter((pack) => !carried.has(pack.id));
    if (added.length === 0) return had;
    // The last guard before anything is written, whatever path put the card in a deck (an edit, a fixed grant, a
    // named choice): a pack that needs another version of one the run keeps is never copied in. The write is refused
    // rather than storing a combination that was never checked together.
    const runPacks = carriedNow;
    const clashing = packsClashingWithRun(wanted, runPacks);
    const bad = added.find((pack) => clashing.has(pack.id));
    if (bad) {
      const clash = this.#packVersionClash(previous, bad, wanted, runPacks);
      throw new Error(clash ? t("campaign.deck.packVersionClash", clash) : `pack "${bad.id}" clashes with this run`);
    }
    // A house-rule pack copied in only for a seat's printing (the run's rule is off) applies nothing pool-wide.
    const rules = previous.houseRules ?? [];
    // Newly copied in, a pack is cut to the checklist's values as they are now (issue #1443), as at signing.
    const heroPacks = [
      ...had,
      ...added.map((pack) => {
        const copy = scopedHouseRulePack(pack, hasHouseRuleScope(pack) ? this.#settingValuesOf(pack) : undefined);
        return rules.includes(pack.id) ? copy : onlyItsPrintings(copy);
      }),
    ];
    setOpenRunPacks(carriedPacksOf({ ...previous, heroPacks }));
    return heroPacks;
  }

  /**
   * `composedAgain`: the easier start rides along when the new log still holds that node's composed issue, or when no
   * issue was composed on either side (a deck edit); a fold (an attempt before, none after) drops it, so a retry of the
   * node starts with it off. A discarded attempt is composed again, so it passes the flag to keep it.
   */
  async #put(
    previous: CampaignRecord,
    log: CampaignLog,
    options: { readonly composedAgain?: boolean; readonly adjusted?: boolean } = {},
  ): Promise<CampaignRecord> {
    this.#assertWritable(previous);
    return this.storage.put(this.#nextRecord(previous, log, options));
  }

  /**
   * The read-only guard (docs/online-campaigns.md 6.2): an online copy is never written offline, by any path here. A field check,
   * so a run without `online` pays nothing and loads no online code. The storage refuses the same write as a backstop.
   */
  #assertWritable(record: Pick<CampaignRecord, "id" | "online">): void {
    if (isOnlineCopy(record)) throw new ReadOnlyCopyError(record.id);
  }

  /**
   * Stores the room's copy of a run on this device (docs/online-campaigns.md 6.2): each pack the copy names is swapped for the
   * installed pack of the same id and version (`hydrateCampaignRecord`, loaded only now, so an offline device never loads it), then
   * the storage replaces only an equal or descendant copy and keeps at most 20. Never writes over a run this device holds.
   */
  async storeCopy(record: CampaignRecord, mark: OnlineCopyMark): Promise<StoreCopyOutcome> {
    const { hydrateCampaignRecord } = await import("../live/campaign-room.js");
    return this.storage.storeCopy(hydrateCampaignRecord(record, this.#installedPacks()), mark);
  }

  /**
   * Swaps the stored copy the player agreed to discard (`expected`: its stamp) for the room's copy, in one storage
   * transaction (docs/online-campaigns.md 6.5, Replace). The incoming record is checked first, with nothing stored: it is the
   * run `runId` (record and mark), it can be hosted by this build (active, readable), and it is within the room's message
   * size. `replaced` is answered only after the row is committed; any refusal or a throwing storage leaves the old copy as it
   * was. A run this device holds is never replaced.
   */
  async replaceCopy(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceCopyResult> {
    if (String(record.id) !== runId || mark.runId !== runId) return { status: "refused", reason: "invalid" };
    // Loaded only now: an offline device that never replaces a copy keeps these out of the service's static graph.
    const [{ MAX_LOG_BYTES }, { campaignRecordCanHost }] = await Promise.all([
      import("@mc/sync-worker/room-protocol"),
      import("../view/campaign-list-model.js"),
    ]);
    // The size is the room's copy as it arrived (packs as references), the same measure the keeper uses.
    if (new TextEncoder().encode(JSON.stringify(record)).length > MAX_LOG_BYTES) {
      return { status: "refused", reason: "too-big" };
    }
    const { hydrateCampaignRecord } = await import("../live/campaign-room.js");
    const hydrated = hydrateCampaignRecord(record, this.#installedPacks());
    if (!campaignRecordCanHost(hydrated)) return { status: "refused", reason: "invalid" };
    return this.storage.replaceCopy(runId, expected, hydrated, mark);
  }

  /**
   * "Take the room's version" (docs/host-migration.md 2.14), after the screen's explicit confirm: replaces this device's own run
   * with the room's newer one in one storage transaction, only while the run's stamp still equals `expected` and `mark.stamp` is
   * ahead of it. The incoming record gets the same checks as `replaceCopy` before anything is asked of the storage.
   */
  async replaceRun(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceRunResult> {
    if (String(record.id) !== runId || mark.runId !== runId) return { status: "refused", reason: "invalid" };
    const [{ MAX_LOG_BYTES }, { campaignRecordCanHost }] = await Promise.all([
      import("@mc/sync-worker/room-protocol"),
      import("../view/campaign-list-model.js"),
    ]);
    if (new TextEncoder().encode(JSON.stringify(record)).length > MAX_LOG_BYTES) {
      return { status: "refused", reason: "too-big" };
    }
    const { hydrateCampaignRecord } = await import("../live/campaign-room.js");
    const hydrated = hydrateCampaignRecord(record, this.#installedPacks());
    if (!campaignRecordCanHost(hydrated)) return { status: "refused", reason: "invalid" };
    return this.storage.replaceRun(runId, expected, hydrated, mark);
  }

  /** Promotes a stored copy to a run this device writes (when a room is bound to it); see `CampaignStorage.promoteCopy`. */
  promoteCopy(id: string, branch?: string, expected?: CampaignStamp): Promise<PromoteOutcome> {
    return this.storage.promoteCopy(id, branch, expected);
  }

  /** Removes an online copy to free one of the 20; a run is never removed. */
  deleteCopy(id: string): Promise<boolean> {
    return this.storage.deleteCopy(id);
  }

  /** The portable stamp of the stored run or copy (derived on read, `stampOf`), or null when there is none. */
  async stampOf(id: string): Promise<CampaignStamp | null> {
    const record = await this.storage.load(id);
    return record ? stampOfRecord(record) : null;
  }

  /** The record `#put` writes for `log` over `previous`, built and not written (a conditional write builds it the same way). */
  #nextRecord(
    previous: CampaignRecord,
    log: CampaignLog,
    options: { readonly composedAgain?: boolean; readonly adjusted?: boolean } = {},
  ): CampaignRecord {
    const keepEasierStart =
      previous.easierStartNodeId !== undefined &&
      (options.composedAgain === true ||
        log.attempt?.nodeId === previous.easierStartNodeId ||
        (!log.attempt && !previous.attempt));
    const keepSetupVariant =
      previous.setupVariant !== undefined &&
      (options.composedAgain === true ||
        log.attempt?.nodeId === previous.setupVariant.nodeId ||
        (!log.attempt && !previous.attempt));
    const keepIssueModes = options.composedAgain === true || log.attempt !== undefined || !previous.attempt;
    // The runner spreads the whole record into the log it returns, so a stale flag must be taken off before it is decided.
    const {
      easierStartNodeId: _stale,
      issueModes: _staleModes,
      setupVariant: _staleVariant,
      ...bare
    } = log as CampaignLog & Pick<CampaignRecord, "easierStartNodeId" | "issueModes" | "setupVariant">;
    // `seatLifts` and `seatDecks` ride in `bare` (the runner spreads the whole record), so a write that changes one passes its own.
    // A seat's rule printing no carried copy has (its hero was switched off at signing, back on since) is dropped before
    // the packs are worked out, so it pulls no pack into the run and the next game never asks the engine for it (#1443).
    const hadPacks = heroPacksCarriedBy(bare) ?? previous.heroPacks ?? [];
    const missing = offRulePrintings(
      this.#installedPacks(),
      (pack) => this.#settingValuesOf(pack),
      carriedPacksOf({ ...previous, heroPacks: hadPacks }),
    );
    const seats = bare.seats.some(
      (seat) => seat.identityPrinting !== undefined && missing.has(seat.identityPrinting as string),
    )
      ? bare.seats.map((seat) => {
          if (seat.identityPrinting === undefined || !missing.has(seat.identityPrinting as string)) return seat;
          const { identityPrinting: _cut, ...rest } = seat;
          return rest;
        })
      : bare.seats;
    const heroPacks = this.#heroPacksAfter(previous, { ...bare, seats });
    const next: CampaignRecord = {
      ...bare,
      seats,
      recordSchema: previous.recordSchema,
      name: previous.name,
      box: previous.box,
      createdAt: previous.createdAt,
      updatedAt: this.#now(),
      ...(previous.deckFreezeOptIns ? { deckFreezeOptIns: previous.deckFreezeOptIns } : {}),
      ...(previous.tableRules ? { tableRules: previous.tableRules } : {}),
      ...(previous.houseRules ? { houseRules: previous.houseRules } : {}),
      ...(previous.houseRulePacks ? { houseRulePacks: previous.houseRulePacks } : {}),
      ...(previous.pack ? { pack: previous.pack } : {}),
      ...(heroPacks.length > 0 ? { heroPacks } : {}),
      ...(keepEasierStart ? { easierStartNodeId: previous.easierStartNodeId } : {}),
      ...(keepSetupVariant ? { setupVariant: previous.setupVariant } : {}),
      ...(previous.adjusted === true || options.adjusted === true ? { adjusted: true as const } : {}),
      ...(previous.online ? { online: previous.online } : {}),
      ...(keepIssueModes && previous.issueModes ? { issueModes: previous.issueModes } : {}),
    };
    return next;
  }
}

/** `record` with seat `seatNumber`'s accepted lifts set (`{}` or none clears it); the record itself when nothing changes. */
function withSeatLifts(
  record: CampaignRecord,
  seatNumber: number,
  lifts: DeckLiftSettings | undefined,
): CampaignRecord {
  if (lifts === undefined) return record;
  const { seatLifts: held, ...rest } = record;
  const key = String(seatNumber);
  const kept = Object.fromEntries(Object.entries(held ?? {}).filter(([seat]) => seat !== key));
  const next = lifts.on || lifts.off ? { ...kept, [key]: lifts } : kept;
  return Object.keys(next).length > 0 ? { ...rest, seatLifts: next } : (rest as CampaignRecord);
}
