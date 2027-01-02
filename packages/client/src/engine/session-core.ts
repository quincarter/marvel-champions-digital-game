/**
 * The engine, driven. Both hosts run exactly this — the worker on its own
 * thread, the local host in-thread — so a game behaves identically in Vitest
 * and in the browser.
 *
 * It owns the one `GameSession` and its log, and after every state change it
 * computes `legalActions` for the player who must act, so highlighting is ready
 * before the player looks (PLAN.md Phase 4, "legal moves are computed ahead of
 * time"). It never touches the DOM, Phaser, or `postMessage`.
 *
 * **Persistence.** With a `GameStorage` it also keeps the game on disk, as a
 * log: the setup config and baseline when a game starts, then each command as
 * it lands. Resuming replays that log through the pure engine, so a game that
 * survives a refresh is the same game to the command, and its `GameRecord` is
 * folded from the same events it would have produced live. The record is never
 * written anywhere — only the log is — so the two can't drift apart.
 *
 * **Setup failures keep their engine error code.** `createGame` refuses an
 * illegal deck with `illegal_deck` and its own per-seat `illegalDecks`
 * (PLAN.md Phase 9: "a client can route it to 'fix this deck'"). Throwing a
 * plain `Error` here would flatten that down to a message string before the
 * client ever saw it, so `start`/`resume` throw `SetupError` instead, which
 * keeps `code` and `illegalDecks` alongside the message. `engine.worker.ts`
 * forwards those two fields on its `failed` reply so a worker-hosted game
 * loses nothing `LocalEngineHost` (same thread, no serialization) keeps for free.
 */

import { cardsOfComposedSets, civilWarCompetitive, playableStarterDeckSetup } from "@mc/cards";
import { notReadySeatIdentity } from "./not-ready-seats.js";
import { cardId } from "@mc/content";
import { previousGameFacts } from "./previous-game-facts.js";
import {
  POOL_VERSION,
  POOL_STARTER_DECKS,
  buildScenario,
  poolViewOfPacks,
  type PlayableScenarioOptions,
} from "../content/pool.js";
import {
  packsOwningContent,
  poolWithPacks,
  seatsWithPackDecks,
  withHouseRuleTraits,
  type PackRuntime,
} from "../packs/pack-runtime.js";
import { scenarioWithPacks } from "@mc/mod-sdk/game";
import {
  applyCommand,
  createGame,
  groupId,
  inboundCommand,
  podOutboundOf,
  legalActions as queryLegalActions,
  preview as previewCommand,
  type OutcomePreview,
  type PreviewAnswers,
  legalTargets as queryLegalTargets,
  type BasicPowerRef,
  sessionApply,
  startSession,
  type Command,
  type EngineDeps,
  type EngineError,
  type EngineErrorCode,
  type EventState,
  type GameEvent,
  type GameSession,
  type GameState,
  type IllegalDeck,
  type LegalActions,
  type PlayerId,
  type PodInboundEvent,
  type PodOutbound,
  type PodSetup,
  type SealedGameState,
  type SharedPodState,
} from "@mc/engine";
import type { BackOutTrailEntry } from "../view/back-out.js";
import { sealForTable } from "../view/hidden-reverse.js";
import type { PresenceGame } from "../view/discord-presence.js";
import { presenceGameOf } from "../view/discord-presence-game.js";
import { liveGameOf } from "../live/live-game.js";
import { judgeProposal } from "../live/proposal-judge.js";
import type { ProposalRefusal } from "@mc/sync-worker/room-protocol";
import { gidOfGame, type LiveGame } from "../live/live-publisher.js";
import { isChecksumPosition, replayChecksum } from "../replay/replay-file.js";
import type { PaymentState } from "../view/payment-model.js";
import { judgePayment, type JudgedPayment } from "../view/payment-verdict.js";
import { actingPlayer } from "./acting-player.js";
import { CLIENT_VERSION } from "../version.js";
import { buildCommit } from "../view/app-version.js";
import { emptyRecord, recordEvents, type GameRecord } from "./game-record.js";
import { summarizeGame } from "./game-summary.js";
import type { CampaignRecord, CampaignStorage } from "./campaign-storage.js";
import { isUnfoldedCampaignGame, settledGameIdsOf } from "../campaign/unfolded-game.js";
import { isRoomGuestSave, staleHostRowIds, type RoomPlayRecord } from "./room-play.js";
import { seatResultOfState } from "../view/team-outcome.js";
import { BACKFILL_BUSY, backfillSummaries } from "./summary-backfill.js";
import { refusalFromWriter, ResumeRefusalError, resumeRefusalMessage } from "./resume-refusal.js";

/** Commands a backfill replay runs between yields. */
const BACKFILL_YIELD_EVERY = 40;
/** The most one gap between commands adds to a game's time played (`SaveMeta.playedMs`): longer is time away. */
export const PLAY_GAP_CAP_MS = 5 * 60 * 1000;
import {
  isCurrentSchema,
  isNewerSchema,
  SAVE_SCHEMA,
  writtenByNewerApp,
  writtenByOtherBuild,
  type GameStorage,
  type WriterStamp,
  type SaveMeta,
  type SaveStatus,
} from "./game-storage.js";
import type {
  FilledTargets,
  CardPool,
  EpicGroupPlacement,
  LegalActionsFor,
  RewindOptions,
  SavedGame,
  SealedEventState,
  SealedStateWithoutPool,
  SessionConfig,
  VillainPhaseSeedCore,
  StateWithoutPool,
} from "./host.js";
import type { PlayPayment, PlayPaymentQuestion } from "@mc/engine";
import { playPayment as readPlayPayment } from "@mc/engine";

/** Shown when a save is from a newer build (a linked device that updated first). */
export const NEWER_SAVE_MESSAGE = resumeRefusalMessage({ kind: "newer" });

/** An update as it crosses a thread boundary: no card pool, so it stays ~68 KB. */
export interface Snapshot {
  readonly version: number;
  readonly state: SealedStateWithoutPool;
  readonly events: readonly GameEvent[];
  readonly legal: LegalActionsFor | null;
  /** What the game-over screen reports, folded from every command so far. */
  readonly record: GameRecord;
  /** The setup this game came from, so a rematch can reuse it — for a resumed game too. */
  readonly config: SessionConfig | null;
  /**
   * Set once a write to storage has failed. The game plays on — nothing about
   * the rules depends on the disk — but it may not survive a refresh, and the
   * player should be told rather than find out by losing it.
   */
  readonly saveError: string | null;
  /** The id this game is stored under, or null when it isn't being saved; device sync leaves the open game alone. */
  readonly gameId?: string | null;
  /**
   * The admission id a live room gives this game (`gidOfGame`, from the key the publisher streams it under and its start
   * time): known with or without a save, so a host can tell the room's `started` for this very game. Absent when the game
   * is not `watchable`.
   */
  readonly liveGid?: string;
  /** A resumed game only: every event the replay produced (setup, then each command), so the board's log can show the game so far. Absent otherwise. */
  readonly history?: readonly GameEvent[];
  /** A resumed game only: each replayed command with its events and RNG draw counts (`EngineUpdate.trail`). */
  readonly trail?: readonly BackOutTrailEntry[];
  /** A resumed game only: its last villain phase, to rebuild the walkthrough after a reload (`EngineUpdate.villainPhase`). */
  readonly villainPhase?: VillainPhaseSeedCore;
  /** The table at the villain phase's events, where the command had any (`EngineUpdate.states`). */
  readonly states?: readonly SealedEventState[];
  /** The game was adjusted by hand or undone past a reveal (`SaveMeta.adjusted`, issue #791). Absent otherwise. */
  readonly adjusted?: true;
}

export type CoreDispatch =
  | { readonly ok: true; readonly snapshot: Snapshot }
  | { readonly ok: false; readonly error: EngineError };

/**
 * A command the engine just applied, before the table's snapshot (its legal actions above all) is built: what a room's
 * stream needs, so a move goes out to the other seats without waiting on work only this device's table reads (#1364).
 */
export interface AppliedCommand {
  readonly command: Command;
  /** The command count now. */
  readonly version: number;
  readonly outcome: GameState["outcome"];
  readonly events: readonly GameEvent[];
}

/** A strict lobby room's game (`SessionConfig.roomPlayMode`) takes no Undo, Back out or Manual adjust. */
/** A rewind worked out for an older table than the game now has (a seat's command landed first). */
export const MOVED_REFUSAL = "The table moved on while this was being decided";
export const STRICT_REFUSAL = "Strict rules: the host turned this off";
export const POD_REFUSAL = "Epic Multiplayer: the pod has already heard what this move did, so it cannot be taken back";
/** A room whose Undo setting is Off (`SessionConfig.roomUndo`) takes no Undo or Back out either. */
export const UNDO_OFF_REFUSAL = "The host turned Undo off";

/**
 * A setup (`start`/`resume`) refusal, carrying the engine's own `code` and — for
 * `illegal_deck` — which seat and why, rather than only a flattened message. A
 * plain `{ code, illegalDecks }` payload rides alongside this over the worker
 * boundary (`protocol.ts`'s `failed` reply) since a class instance's own fields
 * don't reliably survive structured clone; `WorkerEngineHost` reconstructs a
 * `SetupError` from those two fields so the main thread sees the same shape
 * whether the game runs local or in the worker.
 */
export class SetupError extends Error {
  readonly code: EngineErrorCode;
  readonly illegalDecks: readonly IllegalDeck[] | undefined;

  constructor(engineError: EngineError) {
    super(engineError.message);
    this.name = "SetupError";
    this.code = engineError.code;
    this.illegalDecks = engineError.illegalDecks;
  }
}

export interface CoreOptions {
  /** Omit for a game that lives only as long as the page. */
  readonly storage?: GameStorage | null;
  /**
   * The campaign records, read by `deleteSaves` to keep a campaign game whose result no log holds yet. Omit and no
   * campaign game is deleted.
   */
  readonly campaigns?: CampaignStorage | null;
  readonly now?: () => number;
  readonly newId?: () => string;
  /** The build's version (default `CLIENT_VERSION`); a game last written by a newer one is not resumed. */
  readonly appVersion?: string;
  /** The card-pool fingerprint (default `POOL_VERSION`) and build commit (default `buildCommit()`) this build writes. */
  readonly contentVersion?: string;
  readonly build?: string;
}

/** Splits the card pool off a state; the host re-attaches it on the other side. */
const stripPool = (state: GameState): StateWithoutPool => {
  const { cardPool: _cardPool, ...rest } = state;
  return rest;
};

/** The same for the sealed state a snapshot carries. */
export const stripSealedPool = (state: SealedGameState): SealedStateWithoutPool => {
  const { cardPool: _cardPool, ...rest } = state;
  return rest;
};

/**
 * The events whose state the villain phase's replay may draw the table from (issue #386): every event of the phase,
 * from the step that opens it (its `stepChanged` is emitted with the new step already set).
 */
export const inVillainPhase = (_event: GameEvent, state: GameState): boolean => state.step.phase === "villain";

/** Whether a command's events begin a villain phase: the step that opens it, `placeThreat` (RRG 1.8 p. 29). */
export const beginsVillainPhase = (events: readonly GameEvent[]): boolean =>
  events.some(
    (event) => event.type === "stepChanged" && event.to.phase === "villain" && event.to.kind === "placeThreat",
  );

/** A villain phase found in a replay, sealed for the table (`VillainPhaseSeedCore`). */
export const villainPhaseSeedOf = (phase: {
  readonly startCommand: number;
  readonly before: GameState;
  readonly commands: readonly {
    readonly events: readonly GameEvent[];
    readonly states: readonly EventState[];
    readonly after: GameState;
  }[];
}): VillainPhaseSeedCore => ({
  startCommand: phase.startCommand,
  before: stripSealedPool(sealForTable(phase.before)),
  commands: phase.commands.map((command) => ({
    events: command.events,
    states: sealedEventStates(command.states),
    after: stripSealedPool(sealForTable(command.after)),
  })),
});

/**
 * The recorded states as the table may read them: sealed like the snapshot's own state, without the pool, and only
 * where the state changed since the last one kept (an event that moved nothing adds nothing to send).
 */
export function sealedEventStates(states: readonly EventState[]): readonly SealedEventState[] {
  const kept: SealedEventState[] = [];
  let last: GameState | null = null;
  for (const { at, state } of states) {
    if (state === last) continue;
    last = state;
    kept.push({ at, state: stripSealedPool(sealForTable(state)) });
  }
  return kept;
}

/**
 * The hero a base precon id seats, resolved the way the scenario builder resolves it (`playableStarterDeckSetup`, which
 * knows every playable precon, a not-ready pack's included, not only the ones the app offers); undefined for an id it
 * doesn't know, which `createGame` then reports.
 */
const identityOfStarterDeck = (starterDeckId: string): string | undefined => {
  try {
    return playableStarterDeckSetup(starterDeckId).identityCardId as string;
  } catch {
    return undefined;
  }
};

/** Base-game precon ids: a pack deck may never take one (`seatsWithPackDecks`). */
const BASE_DECK_IDS: ReadonlySet<string> = new Set(POOL_STARTER_DECKS.map((deck) => deck.id as string));

/**
 * The one place a `SessionConfig` becomes a `GameSetupConfig` — shared by `start`, `resume` and the read-only
 * replay cursor, so none of them can disagree about what a save means.
 *
 * `modes` (RRG 1.8's mode set) is spread only when the config carries one. That's the backward-compatible read
 * path for every save written before the field existed: those configs have `difficulty` alone, the builder
 * derives the mode set from it (`@mc/cards`'s `resolveModes`), and the resulting setup is identical to what the
 * save originally replayed against.
 *
 * `campaign` (docs/campaign-mode-design.md §7.1's `CampaignGameInput`) is attached after `buildScenario` runs,
 * never threaded through its options: it becomes `GameSetupConfig.campaign` verbatim, exactly as
 * `createGame({ ...config, campaign: start.input }, deps)` does in the campaign runner's own tests
 * (`@mc/cards`'s `trors.test.ts`). Absent for every standalone game, so its setup is unchanged.
 *
 * `campaignEncounterSets` (`CampaignGameStart.encounterSets`) is folded in the same way, after `buildScenario`:
 * its ids are turned into actual cards (`@mc/cards`'s `cardsOfComposedSets`, against this app's own `POOL_CARDS`,
 * the same pool every scenario is built against) and appended to `encounterDeck`/`setAside`, mirroring exactly
 * what `mts.qa.test.ts`'s `realGame` and `gmw.qa.test.ts`'s own equivalent do for a "real game" test. Absent for
 * every standalone game and for a campaign save written before this field existed, so neither's setup changes.
 */
const scenarioFor = (config: SessionConfig) => {
  if (config.competitive) return competitiveScenarioFor(config);
  const view = viewOf(config);
  // A pack's own scenario, or a pack's modular set at any scenario, goes through the SDK's builder, which knows the
  // packs' scenario and encounter set records; every other game takes the base builder exactly as before.
  const packContent = usesPackContent(config, view.packs);
  const build = packContent
    ? (id: string, options: PlayableScenarioOptions) => scenarioWithPacks(id, options, view.packs)
    : buildScenario;
  const scenarioBuilt = build(config.scenarioId, {
    difficulty: config.difficulty,
    players: view.packs.length > 0 ? seatsWithPackDecks(config.players, view.packs, BASE_DECK_IDS) : config.players,
    seed: config.seed,
    ...(config.modes ? { modes: config.modes } : {}),
    ...(config.modularSetIds ? { modularSetIds: config.modularSetIds } : {}),
    ...(config.firstPlayerIndex !== undefined ? { firstPlayerIndex: config.firstPlayerIndex } : {}),
    ...(config.villainVersions ? { villainVersions: config.villainVersions } : {}),
    ...(config.difficultySets ? { difficultySets: config.difficultySets } : {}),
    ...(config.genePoolThreatPerPlayer ? { genePoolThreatPerPlayer: config.genePoolThreatPerPlayer } : {}),
    ...(config.horsemanSides ? { horsemanSides: config.horsemanSides } : {}),
    ...(config.easierStart ? { easierStart: true } : {}),
    ...(config.villainSetId ? { villainSetId: config.villainSetId } : {}),
    ...(config.villainCardId ? { villainCardId: config.villainCardId } : {}),
    ...(config.setupVariantId ? { setupVariantId: config.setupVariantId } : {}),
    ...(config.mainSchemeModularChoices ? { mainSchemeModularChoices: config.mainSchemeModularChoices } : {}),
    ...(config.mainSchemePicks ? { mainSchemePicks: config.mainSchemePicks } : {}),
    ...(config.setAsideModularSetIds ? { setAsideModularSetIds: config.setAsideModularSetIds } : {}),
    ...(config.extraModularSetIds ? { extraModularSetIds: config.extraModularSetIds } : {}),
    ...(config.houseModularSetIds?.length ? { houseModularSetIds: config.houseModularSetIds } : {}),
    ...(config.nemesisModularSetIds?.length ? { nemesisModularSetIds: config.nemesisModularSetIds } : {}),
    ...(config.setupOptions ? { setupOptions: config.setupOptions } : {}),
    ...(config.mainSchemeStageIds ? { mainSchemeStageIds: config.mainSchemeStageIds } : {}),
    ...(config.gameMode ? { gameMode: config.gameMode } : {}),
    ...(config.stack ? { stack: config.stack } : {}),
  });
  // Modular sets beyond the scenario's count (the house rule, #761) are built by the scenario builder (`houseModularSetIds`).
  const built = scenarioBuilt;
  // The packs' cards join the pool the builder made, never replace it: a builder may put a card of its own there (a
  // Civil War side's gathered main scheme, whose stages the setup names by index; #1877). The SDK's builder has already
  // added them, so only the house rules' traits are left. They ride with the config (`SessionConfig.packs`), so this
  // worker needs no packs of its own and a resume rebuilds the same pool.
  const setup =
    view.packs.length === 0
      ? built
      : {
          ...built,
          cards: packContent ? withHouseRuleTraits(built.cards, view.packs) : poolWithPacks(built.cards, view.packs),
        };
  const seated = config.outsideFacts
    ? {
        ...setup,
        players: setup.players.map((player, seat) =>
          config.outsideFacts![seat] ? { ...player, outsideFacts: config.outsideFacts![seat] } : player,
        ),
      }
    : setup;
  const removed = (config.campaignRemovedCards ?? []).map((id) => cardId(id));
  const withEncounterSets = config.campaignEncounterSets
    ? {
        ...seated,
        encounterDeck: [
          ...seated.encounterDeck,
          ...cardsOfComposedSets(view.cards, config.campaignEncounterSets.deck, removed),
        ],
        setAside: [
          ...(seated.setAside ?? []),
          ...cardsOfComposedSets(view.cards, config.campaignEncounterSets.setAside, removed),
        ],
      }
    : seated;
  const withCampaign = config.campaign ? { ...withEncounterSets, campaign: config.campaign } : withEncounterSets;
  const withRules = config.tableRules ? { ...withCampaign, tableRules: config.tableRules } : withCampaign;
  return config.epic ? withEpicPlacement(withRules, config.epic) : withRules;
};

/**
 * A Civil War Competitive game's setup (issue #883): each team's seats and the scenario it sealed for the other,
 * through `@mc/cards`' `civilWarCompetitive`, which refuses what MC56 forbids (a team on the wrong side, a team of 0 or
 * 3, a 1v2 or 2v1 table). The tie-break option (plan Q9 C) rides into the engine's `competitive` setup.
 */
function competitiveScenarioFor(config: SessionConfig) {
  const competitive = config.competitive!;
  const [first, second] = competitive.teams;
  const team = (t: typeof first, players: SessionConfig["players"]) => ({
    leaderScenarioId: t.leaderScenarioId,
    scenario: {
      ...(t.modularSetIds.length > 0 ? { modularSetIds: t.modularSetIds } : {}),
      ...(t.mainSchemeStageIds.length > 0 ? { mainSchemeStageIds: t.mainSchemeStageIds } : {}),
      ...(t.extraModularSetIds?.length ? { extraModularSetIds: t.extraModularSetIds } : {}),
    },
    players,
  });
  let built: ReturnType<typeof civilWarCompetitive>;
  try {
    built = civilWarCompetitive({
      seed: config.seed,
      ...(config.difficulty === "expert" ? { difficulty: "expert" as const } : {}),
      teams: [
        team(first, config.players.slice(0, first.playerCount)),
        team(second, config.players.slice(first.playerCount)),
      ],
    });
  } catch (cause) {
    // A choice MC56 forbids (a 1v2 table, a set of the other side): the same `SetupError` an engine refusal is, so a
    // hot-seat start, a resume or a replay file reports it as a setup that cannot be made rather than a crash.
    throw new SetupError({ code: "invalid_setup", command: null, message: describeCause(cause) });
  }
  const setup = built.competitive
    ? { ...built, competitive: { ...built.competitive, tieBreaks: competitive.tieBreaks } }
    : built;
  return config.tableRules ? { ...setup, tableRules: config.tableRules } : setup;
}

/**
 * One group of an Epic Multiplayer game (issue #882): `@mc/cards`' `epicGroupScenario`'s last step (the pod record of a
 * scenario with neutral cards, made a group of a pod with a coordinator outside this engine), applied to a scenario
 * already built here so packs, tables rules and the rest of the setup go through the one `scenarioFor`.
 */
function withEpicPlacement<T extends { readonly pod?: PodSetup }>(setup: T, epic: EpicGroupPlacement): T {
  if (!setup.pod) throw new Error("this scenario has no neutral cards: it has no Epic Multiplayer Mode");
  return {
    ...setup,
    pod: {
      ...setup.pod,
      groupId: groupId(epic.groupId),
      coordinator: "remote",
      groupsInPod: epic.groupIdsInPod.length,
      groupsInGame: epic.groupsInGame,
      playersInGame: epic.playersInGame,
      groupIdsInPod: epic.groupIdsInPod.map((id) => groupId(id)),
    },
  };
}

/** Whether a game's scenario or one of its modular picks belongs to one of its packs. */
const usesPackContent = (config: SessionConfig, packs: readonly PackRuntime[]): boolean =>
  packs.length > 0 &&
  packsOwningContent(
    config.scenarioId,
    [
      ...(config.modularSetIds ?? []),
      ...(config.extraModularSetIds ?? []),
      ...(config.houseModularSetIds ?? []),
      ...(config.nemesisModularSetIds ?? []),
    ],
    packs,
  ).length > 0;

/** The engine deps a game runs with: the base game's, plus its packs' abilities (`SessionConfig.packs`). */
const viewOf = (config: SessionConfig | null) => poolViewOfPacks(config?.packs);
const depsOf = (config: SessionConfig | null): EngineDeps => viewOf(config).deps;

/**
 * The save's status. A competitive game counts this device's team's result (`seatResultOf`): won, lost or a tie.
 * A concession is a real, finished session that resolved to neither a win nor a loss, which is exactly what `abandoned`
 * already means to `view/results-history.ts`: played, but not a result.
 */
const statusOf = (state: GameState, config: SessionConfig | null): SaveStatus => {
  const result = seatResultOfState(state, config?.localSeats);
  if (result === null) return "active";
  return result === "win" ? "won" : result === "loss" ? "lost" : result === "tie" ? "tie" : "abandoned";
};

/**
 * A guest's finished copy of a room game (#909), built by replaying the log it watched: the row `GameStorage.createFinished`
 * writes. Status, round, outcome and summary come out as they do for a game this device played (`statusOf`,
 * `summarizeGame`), counted for the seats the guest held (`roomPlay.mySeats`). Null when the log does not replay or
 * the game is not over, so a half game never becomes a row.
 */
export function finishedGuestRow(
  base: Pick<SaveMeta, "id" | "config" | "createdAt" | "updatedAt"> & { readonly roomPlay: RoomPlayRecord },
  storedInitialState: StateWithoutPool,
  commands: readonly Command[],
  /**
   * The table after `commands` and its record, when the caller already holds them (a seat follows the log command by
   * command, `SeatCore`): the row is built from them instead of replaying the whole log again, which on a long game
   * held the seat worker for seconds as the game ended (#1364).
   */
  played?: { readonly state: GameState; readonly record: GameRecord },
): { readonly meta: SaveMeta; readonly initialState: StateWithoutPool; readonly commands: readonly Command[] } | null {
  const config = base.config;
  let record: GameRecord;
  let state: GameState;
  if (played) {
    ({ state, record } = played);
  } else {
    const baseline = rebuildBaseline(config, storedInitialState);
    record = recordEvents(emptyRecord(), baseline.setupEvents, baseline.initialState, depsOf(config));
    state = baseline.initialState;
    for (const command of commands) {
      const result = applyCommand(state, command, depsOf(config));
      if (!result.ok) return null;
      record = recordEvents(record, result.events, result.state, depsOf(config));
      state = result.state;
    }
  }
  const status = statusOf(state, { ...config, localSeats: base.roomPlay.mySeats });
  if (status === "active") return null;
  const meta: SaveMeta = {
    id: base.id,
    schema: SAVE_SCHEMA,
    config,
    createdAt: base.createdAt,
    updatedAt: base.updatedAt,
    status,
    round: state.round,
    commandCount: commands.length,
    outcome: state.outcome,
    campaignId: null,
    campaignNodeId: null,
    summary: summarizeGame(state, record, depsOf(config), config.players),
    roomPlay: base.roomPlay,
  };
  return { meta, initialState: storedInitialState, commands };
}

const describeCause = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause));

/** What rebuilding a stored game's replay baseline produces. */
export interface ReplayBaseline {
  /** The stored baseline with a freshly-built card pool re-attached. */
  readonly initialState: GameState;
  /** Setup's own events, not stored — a fresh setup emits the same ones deterministically. */
  readonly setupEvents: readonly GameEvent[];
}

/**
 * Rebuilds a stored game's replay baseline: the same scenario-construction
 * path `resume` uses, so `resume` and a read-only replay (S7, `view/replay-
 * cursor.ts`) can never disagree about what a saved log's baseline is. The
 * card pool isn't stored (`game-storage.ts`), so this always sets the
 * scenario up fresh to get one and attaches it to the *stored* state — the
 * stored commands still replay against the stored baseline, never a freshly
 * generated one.
 *
 * Throws `SetupError` if the scenario itself can no longer be set up (a
 * config referencing content that no longer exists).
 */
/**
 * The baseline a setup builds now, without a stored one: what a replay file's game starts from, since a state inside a
 * file is not trusted (`replay/replay-core.ts`). Setup is deterministic from the config, so it is the game's own.
 */
export function freshBaseline(config: SessionConfig): StateWithoutPool {
  const { cardPool: _pool, ...state } = freshGame(config).state;
  return state;
}

/** The game a setup builds now, stopped at its first choice, with what answering its setup choices takes. */
export function freshGame(
  config: SessionConfig,
  refusal = "this game can't be set up",
): { readonly state: GameState; readonly deps: EngineDeps; readonly events: readonly GameEvent[] } {
  const deps = depsOf(config);
  const fresh = createGame(scenarioFor(config), deps);
  if (!fresh.ok) throw new SetupError({ ...fresh.error, message: `${refusal}: ${fresh.error.message}` });
  return { state: fresh.state, deps, events: fresh.events };
}

export function rebuildBaseline(config: SessionConfig, storedInitialState: StateWithoutPool): ReplayBaseline {
  const fresh = freshGame(config, "this saved game can no longer be set up");
  return { initialState: { ...storedInitialState, cardPool: fresh.state.cardPool }, setupEvents: fresh.events };
}

export class EngineSessionCore {
  #session: GameSession | null = null;
  /** The command count, which is also the version every update is stamped with. */
  #version = 0;
  #record: GameRecord = emptyRecord();
  readonly #storage: GameStorage | null;
  readonly #campaigns: CampaignStorage | null;
  readonly #now: () => number;
  readonly #newId: () => string;
  /** This build's version: a game last written by a newer one is never resumed here. */
  readonly #appVersion: string;
  /** What this build stamps on a game and compares a game's stamp against. */
  readonly #writer: WriterStamp;
  /** The stored game this session writes to; null when there is no storage or its creation failed. */
  #gameId: string | null = null;
  /**
   * Every write waits for the one before it, so the stored log is in command
   * order whatever the storage does internally.
   */
  #writes: Promise<void> = Promise.resolve();
  #saveError: string | null = null;
  #config: SessionConfig | null = null;
  /** The lobby revision a new room game was built from (`SessionConfig.roomLobbyRev`); none for a resumed game. */
  #lobbyRev: number | undefined;
  /**
   * Time played in this game so far (`SaveMeta.playedMs`), this session's and every earlier one's. Undefined for a game
   * resumed from a save made before the field existed: a part of its time would read as all of it.
   */
  #playedMs: number | undefined = 0;
  /** When this session last took a command (or started or resumed the game); null with no game. */
  #activeAt: number | null = null;
  /** `SaveMeta.adjusted`: a Manual adjust or an Undo past a reveal happened in this game (issue #791). Never cleared. */
  #adjusted = false;
  /** When the current game was created (a resumed game's stored value), for the live stream's header. */
  #createdAt = 0;
  /** The live room's key for this game when no save id exists: the scenario, the seed and when it began. */
  #liveNonce = "";
  /**
   * A command was applied since `start` or `resume` was called: a game only opened to look at is not one being played.
   * Cleared as the call begins, so while it loads the game being left no longer counts either.
   */
  #playedSinceOpened = false;

  constructor(options: CoreOptions = {}) {
    this.#storage = options.storage ?? null;
    this.#campaigns = options.campaigns ?? null;
    this.#now = options.now ?? (() => Date.now());
    this.#newId = options.newId ?? (() => crypto.randomUUID());
    this.#appVersion = options.appVersion ?? CLIENT_VERSION;
    this.#writer = {
      appVersion: this.#appVersion,
      contentVersion: options.contentVersion ?? POOL_VERSION,
      build: options.build ?? buildCommit(),
    };
  }

  /**
   * Stamps the profile's last finished result onto a plain game's config (Git Gud's `wonPreviousGame`, Q48), so it is
   * part of the stored config and the replay baseline. A config that already carries facts keeps them; a guided run
   * (tutorial, Try-it) takes none, so it stays deterministic; no storage or no finished game leaves the config as is.
   */
  async #withHistoryFacts(config: SessionConfig): Promise<SessionConfig> {
    if (!this.#storage || config.outsideFacts || config.guided) return config;
    let saves: readonly SaveMeta[];
    try {
      saves = await this.#storage.list();
    } catch {
      return config;
    }
    const facts = previousGameFacts(saves, config.players.length);
    return facts ? { ...config, outsideFacts: facts } : config;
  }

  /** Builds the Core scenario and runs RRG setup. Throws `SetupError` with the engine's own code and message. */
  async start(given: SessionConfig): Promise<{ readonly cardPool: CardPool; readonly snapshot: Snapshot }> {
    this.#playedSinceOpened = false;
    // The lobby revision is for the live stream's first start only: kept out of the config that is saved and replayed.
    const { roomLobbyRev, ...unrevised } = given;
    this.#lobbyRev = roomLobbyRev;
    const config = await this.#withHistoryFacts(unrevised);
    // Backstop for the deck gates (`verdictOf`): a hero from a not-ready pack never starts a new game. Resume and
    // replay (`rebuildBaseline`) are left alone so a game that already exists still loads.
    const view = viewOf(config);
    const notReady = notReadySeatIdentity(
      config.players,
      view.packs,
      identityOfStarterDeck,
      view.cardsById,
      BASE_DECK_IDS,
    );
    if (notReady) {
      throw new SetupError({ code: "invalid_setup", command: null, message: `${notReady.name} is not ready yet` });
    }
    const setup = createGame(scenarioFor(config), depsOf(config));
    if (!setup.ok) throw new SetupError({ ...setup.error, message: `setup failed: ${setup.error.message}` });

    this.#session = startSession(setup.state);
    this.#config = config;
    this.#version = 0;
    this.#record = recordEvents(emptyRecord(), setup.events, setup.state, depsOf(config));
    this.#writes = Promise.resolve();
    this.#saveError = null;
    this.#gameId = null;
    this.#playedMs = 0;
    // A room's game with Cheats on counts for nothing from its first command (docs/live-game-rooms.md section 8).
    this.#adjusted = config.roomCheats === true;
    const startedAt = this.#now();
    this.#activeAt = startedAt;
    this.#createdAt = startedAt;
    this.#liveNonce = `${config.scenarioId}:${config.seed}:${startedAt}`;

    if (this.#storage) {
      const id = this.#newId();
      const at = startedAt;
      const meta: SaveMeta = {
        id,
        schema: SAVE_SCHEMA,
        config,
        createdAt: at,
        updatedAt: at,
        status: "active",
        round: setup.state.round,
        commandCount: 0,
        outcome: null,
        campaignId: config.campaign?.campaignId ?? null,
        campaignNodeId: config.campaign?.nodeId ?? null,
        // A new game keeps its time from the start; a save without the field predates it (`#playedMs`).
        playedMs: 0,
        // `exactOptionalPropertyTypes`: `guided` is absent, not `undefined`, on a plain game (`SaveMeta.guided`'s
        // own doc comment — additive, no `SAVE_SCHEMA` bump).
        ...(config.guided ? { guided: config.guided } : {}),
        ...(config.roomCheats ? { adjusted: true as const } : {}),
      };
      try {
        // Awaited, unlike the command writes: a game that isn't recorded yet
        // has nothing for its first command to append to.
        await this.#storage.create(meta, stripPool(setup.state));
        this.#gameId = id;
        if (config.guided) await this.#retireOlderGuided(id, config.guided.kind);
      } catch (cause) {
        this.#saveError = describeCause(cause);
      }
    }

    return { cardPool: setup.state.cardPool, snapshot: this.#snapshot(setup.events) };
  }

  /**
   * A guided run (tutorial, Try-it, lesson) replaces the older one of its kind, so lessons don't pile up now that
   * several games can be in progress (#276). A storage failure here leaves the older run active, which is harmless.
   */
  async #retireOlderGuided(keepId: string, kind: string): Promise<void> {
    // Keyed on `guided.kind` alone, on purpose (owner decision): a new aspect or mechanic Try-it replaces the older
    // one, whichever aspect or mechanic it was, so lessons never pile up.
    const storage = this.#storage;
    if (!storage) return;
    try {
      for (const save of await storage.list()) {
        if (save.id !== keepId && save.status === "active" && save.guided?.kind === kind) {
          await storage.setStatus(save.id, "abandoned");
        }
      }
    } catch {
      // see above
    }
  }

  /** Why a game another build wrote is left as it is: newer, older or another build of this version (#1523). */
  #otherBuildRefusal(meta: SaveMeta): ResumeRefusalError {
    return new ResumeRefusalError(refusalFromWriter(meta.lastPlayedOn, this.#appVersion));
  }

  /**
   * Picks a stored game back up by replaying its log.
   *
   * The card pool isn't stored — it reloads from the bundle — so the scenario
   * is set up again to get it, and the *stored* baseline is what the commands
   * replay against. If any command no longer applies (a card changed under an
   * old save), the game is marked `incompatible` and never offered again,
   * rather than resuming into a state the saved commands never produced.
   */
  async resume(gameId: string): Promise<{ readonly cardPool: CardPool; readonly snapshot: Snapshot }> {
    const storage = this.#storage;
    if (!storage) throw new Error("there is no saved-games storage to resume from");
    this.#playedSinceOpened = false;
    const stored = await storage.load(gameId);
    if (!stored) throw new Error("that saved game is no longer there");
    // A guest's copy of a room game is a record of a game the host owns: nothing here to pick back up.
    if (isRoomGuestSave(stored.meta))
      throw new Error("this is a finished room game kept for your record; it cannot be resumed");
    // A save from an older schema is retired deliberately, before any replay is attempted: its baseline state is a
    // shape this engine no longer has, even if its commands would happen to apply.
    // A save from a NEWER build (another linked device) is left exactly as it is: marking it would sync back and
    // hide a game the other device can still play.
    // Likewise a game last written by a newer APP: it may hold commands this build's rules do not know, and replaying
    // or appending would either fail (and mark it incompatible, which syncs) or write over what the newer build made.
    if (writtenByNewerApp(stored.meta, this.#appVersion)) throw this.#otherBuildRefusal(stored.meta);
    // A newer save format from a build of this same version (the web ships ahead of a release): no version to name.
    if (isNewerSchema(stored.meta)) throw new ResumeRefusalError({ kind: "newer" });
    if (!isCurrentSchema(stored.meta)) {
      await storage.setStatus(gameId, "incompatible");
      throw new ResumeRefusalError({ kind: "olderFormat" });
    }

    let baseline: ReplayBaseline;
    try {
      baseline = rebuildBaseline(stored.meta.config, stored.initialState);
    } catch (cause) {
      // A game another build wrote (other card pool or commit) may simply be one this build cannot read: untouched. Said
      // as what it is, older or another build, never "newer" for a game an older release wrote (#1523).
      if (writtenByOtherBuild(stored.meta, this.#writer)) throw this.#otherBuildRefusal(stored.meta);
      await storage.setStatus(gameId, "incompatible");
      throw cause;
    }
    const { initialState } = baseline;
    // Setup's own events aren't stored; setup is deterministic from the config,
    // so a fresh setup emits the same ones (the scheme's starting threat among them).
    let record = recordEvents(emptyRecord(), baseline.setupEvents, initialState, depsOf(stored.meta.config));
    let state = initialState;
    const history: GameEvent[] = [...baseline.setupEvents];
    const trail: BackOutTrailEntry[] = [];
    // The villain phase the save ends in or just finished, with the commands from the one that began it (issue #989). Only
    // a phase the walkthrough could still be open for: a command taken after the phase left the villain phase means the
    // player started the player phase, so it is dropped, and collecting stops at the command that ends the phase.
    let phase: {
      startCommand: number;
      before: GameState;
      ended: boolean;
      commands: { events: readonly GameEvent[]; states: readonly EventState[]; after: GameState }[];
    } | null = null;
    for (const [index, command] of stored.commands.entries()) {
      const result = applyCommand(state, command, depsOf(stored.meta.config), { recordStates: inVillainPhase });
      if (!result.ok) {
        if (writtenByOtherBuild(stored.meta, this.#writer)) throw this.#otherBuildRefusal(stored.meta);
        await storage.setStatus(gameId, "incompatible");
        throw new Error(
          `this saved game no longer replays (command ${index + 1} of ${stored.commands.length}: ${result.error.message})`,
        );
      }
      trail.push({
        playerId: command.playerId,
        command,
        events: result.events,
        rngDraws: { before: state.rng.draws, after: result.state.rng.draws },
      });
      record = recordEvents(record, result.events, result.state, depsOf(stored.meta.config));
      if (phase?.ended) phase = null;
      if (beginsVillainPhase(result.events)) phase = { startCommand: index, before: state, ended: false, commands: [] };
      if (phase) {
        phase.commands.push({ events: result.events, states: result.states ?? [], after: result.state });
        if (result.state.step.phase !== "villain") phase.ended = true;
      }
      state = result.state;
      history.push(...result.events);
    }

    this.#session = { state, log: { initialState, commands: stored.commands } };
    this.#config = stored.meta.config;
    this.#lobbyRev = undefined;
    this.#version = stored.commands.length;
    this.#record = record;
    this.#gameId = gameId;
    this.#writes = Promise.resolve();
    this.#saveError = null;
    // A new session counts from now: the time since the game was last played, however short, is not play.
    this.#playedMs = stored.meta.playedMs;
    // The log holds every Manual adjust, should a merged or older meta have lost the mark; an Undo past a reveal leaves
    // nothing in the log, so for that the meta is the only record.
    this.#adjusted = stored.meta.adjusted === true || stored.commands.some((command) => command.type === "adjust");
    this.#activeAt = this.#now();
    this.#createdAt = stored.meta.createdAt;
    // No events: a resumed game arrives at its position; it doesn't re-animate getting there.
    return {
      cardPool: initialState.cardPool,
      snapshot: {
        ...this.#snapshot([]),
        history,
        trail,
        ...(phase ? { villainPhase: villainPhaseSeedOf(phase) } : {}),
      },
    };
  }

  /**
   * "Back out" (docs/wave4/back-out.md's own doc comment on the client side, `view/back-out.ts`): truncates the
   * command log to its first `commandCount` commands and replays from the stored baseline, as if every command
   * after that had never been dispatched. `commandCount` is a count the *caller* must have picked only from a
   * legality check the client already ran (`view/back-out.ts`'s "no hidden information came to light" rule) —
   * this itself does no such check; it is a pure, unconditional rewind of the log.
   *
   * Rebuilds the baseline the same way `resume` does (a fresh `createGame`, its card pool re-attached to the
   * *stored* initial state) rather than reusing the live session's own pool, so a rewind produces byte-for-byte
   * the same state a save-then-resume at that command count would. Persists the truncated log immediately (when
   * this session has storage), so a reload after backing out does not resurrect the undone commands.
   */
  async rewindTo(commandCount: number, options: RewindOptions = {}): Promise<Snapshot> {
    const session = this.#require();
    const config = this.#config;
    if (!config) throw new Error("no setup config to rewind against");
    if (config.roomPlayMode === "strict") throw new Error(STRICT_REFUSAL);
    if (options.fromVersion !== undefined && options.fromVersion !== this.#version) throw new Error(MOVED_REFUSAL);
    if (config.roomUndo === "off") throw new Error(UNDO_OFF_REFUSAL);
    if (commandCount < 0 || commandCount > session.log.commands.length) {
      throw new Error(`can't rewind to command ${commandCount} of ${session.log.commands.length}`);
    }
    const truncated = session.log.commands.slice(0, commandCount);
    const baseline = rebuildBaseline(config, stripPool(session.log.initialState));
    let record = recordEvents(emptyRecord(), baseline.setupEvents, baseline.initialState, depsOf(config));
    let state = baseline.initialState;
    for (const command of truncated) {
      const result = applyCommand(state, command, depsOf(config));
      if (!result.ok) throw new Error(`rewind failed to replay: ${result.error.message}`);
      record = recordEvents(record, result.events, result.state, depsOf(config));
      state = result.state;
    }
    // Epic Multiplayer: the pod has already been told, and has answered, what the cut commands did; the sequence numbers
    // of a group with a remote coordinator never go back. (Undo past a reveal and Back out reach here.)
    const now = session.state.pod;
    if (
      now?.coordinator === "remote" &&
      (state.pod?.outboundSeq !== now.outboundSeq || state.pod?.inboundSeq !== now.inboundSeq)
    ) {
      throw new Error(POD_REFUSAL);
    }
    this.#session = { state, log: { initialState: baseline.initialState, commands: truncated } };
    this.#version = truncated.length;
    this.#record = record;
    if (options.adjusted) this.#adjusted = true;

    const storage = this.#storage;
    const gameId = this.#gameId;
    if (storage && gameId) {
      const progress = {
        round: state.round,
        commandCount: truncated.length,
        updatedAt: this.#played(),
        ...this.#playedField(),
        ...this.#adjustedField(),
        status: statusOf(state, config),
        outcome: state.outcome,
        summary: summarizeGame(state, record, depsOf(config), config.players),
      };
      // Chained onto `#writes`, the same queue `#persist` appends onto — a command dispatched just before this
      // rewind may still have an `append` in flight, and truncating ahead of it would let that append land
      // *after* the truncate and silently resurrect the very command this is undoing.
      this.#writes = this.#writes
        .then(() => storage.truncate(gameId, truncated.length, progress))
        .catch((cause: unknown) => {
          this.#saveError ??= describeCause(cause);
        });
      await this.#writes;
    }

    return this.#snapshot([]);
  }

  dispatch(command: Command, applied?: (applied: AppliedCommand) => void): CoreDispatch {
    const session = this.#require();
    if (command.type === "adjust" && this.#config?.roomPlayMode === "strict") {
      return { ok: false, error: { code: "internal_error", message: STRICT_REFUSAL, command } };
    }
    const result = sessionApply(session, command, depsOf(this.#config), { recordStates: inVillainPhase });
    if (!result.ok) return { ok: false, error: result.error };
    this.#session = result.session;
    this.#version += 1;
    this.#playedSinceOpened = true;
    if (command.type === "adjust") this.#adjusted = true;
    this.#record = recordEvents(this.#record, result.events, result.session.state, depsOf(this.#config));
    this.#persist(command, this.#version - 1, result.session.state, this.#played());
    try {
      applied?.({ command, version: this.#version, outcome: result.session.state.outcome, events: result.events });
    } catch {
      // The hook (a room's stream) is nicer-to-have: the command is applied and the table still gets its snapshot.
    }
    const states = sealedEventStates(result.states ?? []);
    return { ok: true, snapshot: { ...this.#snapshot(result.events), ...(states.length > 0 ? { states } : {}) } };
  }

  /**
   * A seat holder's proposal in a lobby room's game (issue #881): dispatched only when it is built on the current
   * command count, the table is waiting on a hero the proposer's seats play (`players`), and the command is that
   * hero's; the engine's own validation still has the last word (a rejection is `illegal`). Accepted, it is applied
   * exactly as a host's own command is, so it joins the same log and streams the same way.
   */
  dispatchProposal(
    command: unknown,
    base: number,
    stamp: string | undefined,
    players: readonly string[],
    applied?: (applied: AppliedCommand) => void,
  ):
    | { readonly ok: true; readonly command: Command; readonly snapshot: Snapshot }
    | { readonly ok: false; readonly reason: ProposalRefusal } {
    const session = this.#session;
    const config = this.#config;
    // Only a game that belongs to a room takes proposals; any other table has no seats to propose from.
    if (!session || !config?.room) return { ok: false, reason: "stale" };
    const verdict = judgeProposal({
      state: session.state,
      count: this.#version,
      base,
      stamp,
      stampNow: () => replayChecksum(session.state),
      players,
      command,
      strict: config.roomPlayMode === "strict",
      ...(config.roomTeams ? { teamOf: (id: string) => config.roomTeams?.[id] } : {}),
    });
    if (!verdict.ok) return verdict;
    const before = this.#version;
    try {
      const result = this.dispatch(verdict.command, applied);
      return result.ok
        ? { ok: true, command: verdict.command, snapshot: result.snapshot }
        : { ok: false, reason: "illegal" };
    } catch {
      // A throw after the command was applied (not before) is not the proposer's fault: the game moved, so it was accepted.
      return this.#version === before
        ? { ok: false, reason: "illegal" }
        : { ok: true, command: verdict.command, snapshot: this.#snapshot([]) };
    }
  }

  legalActions(playerId: PlayerId): LegalActions {
    return queryLegalActions(this.#require().state, playerId, depsOf(this.#config));
  }

  /** `EngineHost.legalTargets`: every target of each basic power a snapshot's `legal` left pending (#1365). */
  legalTargets(playerId: PlayerId, actions: readonly BasicPowerRef[]): FilledTargets {
    const { state } = this.#require();
    const deps = depsOf(this.#config);
    return {
      version: this.#version,
      entries: actions.map((action) => queryLegalTargets(state, playerId, action, deps)),
    };
  }

  /**
   * Judges a pay step's picks against the full state (issue #258): the table only holds the sealed one, and this is
   * the costly half of paying, so it runs here, off the main thread, tagged with the version it was judged at.
   */
  judgePayment(playerId: PlayerId, payment: PaymentState): JudgedPayment {
    return {
      version: this.#version,
      verdict: judgePayment(this.#require().state, playerId, payment, depsOf(this.#config)),
    };
  }

  /**
   * What `command` would do on the table at `version`, or null once the game has moved on. Previewed on the sealed state,
   * the one the table holds, so what stays hidden there stays hidden in the answer.
   */
  preview(command: Command, version: number, answers?: PreviewAnswers): OutcomePreview | null {
    if (!this.#session || version !== this.#version) return null;
    const { state } = this.#session;
    if (this.#sealed?.source !== state) this.#sealed = { source: state, sealed: sealForTable(state) };
    return previewCommand(this.#sealed.sealed, command, depsOf(this.#config), answers);
  }

  /** What a play may be paid with on the table at `version`, read on the same sealed state as a preview. */
  playPayment(question: PlayPaymentQuestion, version: number): PlayPayment | null {
    if (!this.#session || version !== this.#version) return null;
    const { state } = this.#session;
    if (this.#sealed?.source !== state) this.#sealed = { source: state, sealed: sealForTable(state) };
    return readPlayPayment(this.#sealed.sealed, depsOf(this.#config), question);
  }

  /**
   * The stored game to offer as "Continue", or null. A game saved under an older `SAVE_SCHEMA` is retired on the
   * way — marked `incompatible` and skipped — so it is never offered and then fails to replay.
   */
  async latestSave(): Promise<SaveMeta | null> {
    const storage = this.#storage;
    if (!storage) return null;
    // Newest first: a current game is offered, an older-schema one is retired on the way, and one from a newer
    // build is skipped untouched.
    const all = await storage.list();
    const stale = staleHostRowIds(all);
    const active = all.filter((meta) => meta.status === "active" && !isRoomGuestSave(meta) && !stale.has(meta.id));
    for (const meta of active.sort((a, b) => b.updatedAt - a.updatedAt)) {
      // Continue never offers a game this build cannot play; the games list shows it as "update to continue".
      if (isNewerSchema(meta) || writtenByNewerApp(meta, this.#appVersion)) continue;
      if (isCurrentSchema(meta)) return meta;
      await storage.setStatus(meta.id, "incompatible");
    }
    return null;
  }

  /**
   * Every game in progress that this build can resume, newest first, for the title's "In-progress games" list
   * (#276). Guided lesson saves (`meta.guided`) are left out: they are teaching runs, not games to come back to.
   * A save under an older `SAVE_SCHEMA` is retired on the way, as `latestSave` does.
   */
  async activeSaves(): Promise<readonly SaveMeta[]> {
    const storage = this.#storage;
    if (!storage) return [];
    const found: SaveMeta[] = [];
    const all = await storage.list();
    const stale = staleHostRowIds(all);
    for (const meta of all) {
      if (meta.status !== "active" || meta.guided || isRoomGuestSave(meta) || stale.has(meta.id)) continue;
      if (isNewerSchema(meta)) continue;
      // Returned for a newer-app game too (untouched): the list rows it as "update to continue" (`gameRowsOf`).
      if (isCurrentSchema(meta)) found.push(meta);
      else await storage.setStatus(meta.id, "incompatible");
    }
    return found;
  }

  /**
   * Retires a game the player chose to drop: "abandoned", stamped as written now so device sync carries the change.
   * Done here, where the game's appends are, so a retirement and a write can't interleave from two threads.
   */
  async retireSave(gameId: string): Promise<void> {
    await this.#storage?.setStatus(gameId, "abandoned", this.#now());
  }

  /**
   * Deletes finished games from this device's history ("Remove from history", #1159): the summary row, baseline and
   * log of each, so the game leaves Past games and Your stats, and device sync sends the delete on. Progress it
   * already earned stays (the owner, 2026-12-09): before this runs, the main thread's `SessionStore.deleteSaves` copies
   * what progression reads of each game into `mc-retained-progress:<id>` keys (`progression/retained-progress.ts`),
   * and unlocks, champion points and achievements read the saves plus that record. A game still in progress, the one
   * being played and an id not stored are left alone. A campaign game whose result no campaign log holds yet (the
   * player left Game over by "Back to title") is kept too, since `unfoldedGameOf` finds that result only by the save;
   * while the campaign records cannot be read, every finished campaign game is kept. A game of a box no stored record
   * runs (the run was deleted) is only history, and goes. Resolves to how many were deleted.
   */
  async deleteSaves(gameIds: readonly string[]): Promise<number> {
    const storage = this.#storage;
    if (!storage) return 0;
    const wanted = new Set(gameIds);
    const finished = new Map<string, SaveMeta>();
    for (const meta of await storage.list()) {
      if (!wanted.has(meta.id) || meta.id === this.#gameId) continue;
      if (meta.status === "won" || meta.status === "lost" || meta.status === "tie" || meta.status === "abandoned") {
        finished.set(meta.id, meta);
      }
    }
    const settled = await this.#settledGameIds([...finished.values()]);
    let deleted = 0;
    for (const [id, meta] of finished) {
      if (settled === null ? meta.campaignId != null && meta.outcome !== null : isUnfoldedCampaignGame(meta, settled)) {
        continue;
      }
      await storage.delete(id);
      deleted++;
    }
    return deleted;
  }

  /**
   * The campaign games of `saves` a removal cannot lose a result of (`settledGameIdsOf`); null when the campaign
   * records cannot be read. Every record is read, as the Past games page does: a save names its box, not its run.
   */
  async #settledGameIds(saves: readonly SaveMeta[]): Promise<Set<string> | null> {
    if (!saves.some((save) => save.campaignId != null)) return new Set();
    const campaigns = this.#campaigns;
    if (!campaigns) return null;
    try {
      const records: CampaignRecord[] = [];
      for (const summary of await campaigns.list()) {
        const record = await campaigns.load(summary.id);
        if (record) records.push(record);
      }
      return settledGameIdsOf(records, saves);
    } catch {
      return null;
    }
  }

  /**
   * Records how this device played the room game `gameId` (`SaveMeta.roomPlay`). Queued behind the running game's own
   * writes, so it lands after the command appends in flight rather than racing them.
   */
  async recordRoomPlay(gameId: string, roomPlay: RoomPlayRecord): Promise<void> {
    const storage = this.#storage;
    if (!storage) return;
    const stamp = this.#now();
    // Fail closed: the save must be this room's game. An offline save (no room), a save of another room, or one of
    // another admission of this room (a rematch, told apart by the gid the save already recorded) is not this game, and
    // a late update of one room game must never land on it.
    const saved = (await storage.list()).find((meta) => meta.id === gameId);
    const saveRoom = gameId === this.#gameId ? this.#config?.room : saved?.config.room;
    if (saveRoom === undefined) throw new Error(`game ${gameId} is not a room game`);
    if (saveRoom !== roomPlay.roomId) {
      throw new Error(`game ${gameId} belongs to room ${saveRoom}, not ${roomPlay.roomId}`);
    }
    const known = saved?.roomPlay;
    if (known?.gid !== undefined && (known.gid !== roomPlay.gid || known.gameKey !== roomPlay.gameKey)) {
      throw new Error(`game ${gameId} is room game ${known.gameKey}, not ${roomPlay.gameKey}`);
    }
    if (gameId === this.#gameId) {
      const run = this.#writes.then(() => storage.setRoomPlay(gameId, roomPlay, stamp));
      this.#writes = run.catch((cause: unknown) => {
        this.#saveError ??= describeCause(cause);
      });
      // The caller learns of a failed write too (it keeps the record dirty and retries), beside the save error.
      await run;
      return;
    }
    await storage.setRoomPlay(gameId, roomPlay, stamp);
  }

  /**
   * Every saved game, for `view/results-history.ts` (S4/W9's per-scenario and per-deck records). Unlike
   * `latestSave`, this doesn't retire anything: an old-schema `active` save that's merely *listed* here (not
   * offered as "Continue") stays exactly as `GameStorage.list()` returned it — `latestSave` above is the one place
   * that decides an unresumable active save is `incompatible`, and it runs on its own schedule regardless of
   * whether this was ever called.
   */
  async listSaves(): Promise<readonly SaveMeta[]> {
    const storage = this.#storage;
    return storage ? storage.list() : [];
  }

  /**
   * Fills in the card numbers of games finished before the save summary had them (`engine/summary-backfill.ts`), by
   * replaying each one's stored log the way `resume` does. Returns how many games it wrote.
   */
  async backfillSummaries(ids?: readonly string[]): Promise<number> {
    const storage = this.#storage;
    // A game being played comes first: the backfill waits for a quiet moment (the next launch). `#session` stays set
    // once a game has been played this launch, so a later run here also waits for the next launch.
    if (!storage || this.#session) return BACKFILL_BUSY;
    return backfillSummaries(
      storage,
      this.#writer,
      async (stored) => {
        const baseline = rebuildBaseline(stored.meta.config, stored.initialState);
        let record = recordEvents(
          emptyRecord(),
          baseline.setupEvents,
          baseline.initialState,
          depsOf(stored.meta.config),
        );
        let state = baseline.initialState;
        for (const [index, command] of stored.commands.entries()) {
          // A long log yields now and then, so a game started meanwhile is answered between steps.
          if (index > 0 && index % BACKFILL_YIELD_EVERY === 0) await new Promise((resolve) => setTimeout(resolve, 0));
          const result = applyCommand(state, command, depsOf(stored.meta.config));
          if (!result.ok) return null;
          record = recordEvents(record, result.events, result.state, depsOf(stored.meta.config));
          state = result.state;
        }
        const summary = summarizeGame(state, record, depsOf(stored.meta.config), stored.meta.config.players);
        return summary ? { state, summary } : null;
      },
      undefined,
      ids,
    );
  }

  save(): SavedGame {
    const { log } = this.#require();
    return { initialState: log.initialState, commands: log.commands };
  }

  /** Resolves once every write queued so far has settled. */
  flushed(): Promise<void> {
    return this.#writes;
  }

  get version(): number {
    return this.#version;
  }

  /**
   * Adds the time since this session's last command to the time played, at most `PLAY_GAP_CAP_MS` (a player away from
   * the table is not playing), and returns now.
   */
  #played(): number {
    const at = this.#now();
    if (this.#activeAt !== null && this.#playedMs !== undefined) {
      this.#playedMs += Math.min(Math.max(0, at - this.#activeAt), PLAY_GAP_CAP_MS);
    }
    this.#activeAt = at;
    return at;
  }

  /** `playedMs` for a progress write, absent while the game's time is not known. */
  #playedField(): { readonly playedMs?: number } {
    return this.#playedMs === undefined ? {} : { playedMs: this.#playedMs };
  }

  /** `adjusted` for a progress write, absent on a game played by the rules. */
  #adjustedField(): { readonly adjusted?: true } {
    return this.#adjusted ? { adjusted: true } : {};
  }

  #persist(command: Command, seq: number, state: GameState, at: number): void {
    const storage = this.#storage;
    const gameId = this.#gameId;
    // After a failed write every later command would be out of order, so stop.
    if (!storage || !gameId || this.#saveError) return;
    const progress = {
      round: state.round,
      commandCount: seq + 1,
      updatedAt: at,
      ...this.#playedField(),
      ...this.#adjustedField(),
      status: statusOf(state, this.#config),
      outcome: state.outcome,
      summary: summarizeGame(state, this.#record, depsOf(this.#config), this.#config?.players),
    };
    this.#writes = this.#writes
      .then(() => storage.append(gameId, seq, command, progress))
      .catch((cause: unknown) => {
        // The first failure is the cause; the out-of-order rejections that
        // follow it are only consequences, so they don't overwrite it.
        this.#saveError ??= describeCause(cause);
      });
  }

  /** The newest table-sealed state and the engine state it was made from. */
  #sealed: { readonly source: GameState; readonly sealed: GameState } | null = null;

  #snapshot(events: readonly GameEvent[]): Snapshot {
    const { state } = this.#require();
    const sealed = sealForTable(state);
    this.#sealed = { source: state, sealed };
    const toAct = actingPlayer(state);
    return {
      version: this.#version,
      // What the table may read (`sealForTable`): a double-sided card whose other face no player may look at is named
      // by its stand-in (docs/phase7-wave9.md §3.54), a hidden pile is its size (§3.29 (a)) and the campaign log's
      // sealed values are emptied (§3.75), so none of it leaves the engine session. Legal actions are computed from
      // the full state, here.
      state: stripSealedPool(sealed),
      events,
      // Each basic attack and thwart is checked up to its first legal target (#1365): the rest is most of the list's cost
      // on a crowded board, and the board asks for it with `legalTargets` once the update is drawn.
      legal: toAct
        ? {
            playerId: toAct,
            actions: queryLegalActions(state, toAct, depsOf(this.#config), { basicPowerTargets: "first" }),
          }
        : null,
      record: this.#record,
      saveError: this.#saveError,
      config: this.#config,
      gameId: this.#gameId,
      ...this.#liveGidField(),
      ...this.#adjustedField(),
    };
  }

  #liveGidField(): { readonly liveGid?: string } {
    const key = this.liveGameKey();
    return key ? { liveGid: gidOfGame(key, this.#createdAt) } : {};
  }

  /**
   * What Discord Rich Presence says about the table (`view/discord-presence-game.ts`), read from the table-sealed state
   * with the pool still on it. Computed here, in the engine worker, so the main thread never copies the state for it.
   */
  presenceGame(): { readonly game: PresenceGame; readonly gameKey: string } | null {
    if (!this.#session) return null;
    // The sealed state the last snapshot already made (every state change builds one); sealed again only if not.
    const cached = this.#sealed;
    const state = cached && cached.source === this.#session.state ? cached.sealed : sealForTable(this.#session.state);
    const config = this.#config;
    return {
      game: presenceGameOf(state, config),
      gameKey: this.#gameId ?? `${config?.scenarioId}:${config?.seed}`,
    };
  }

  /**
   * The live room's key for this game, or null when nothing is to be streamed (no game, or it is not `watchable`).
   * Stable across a resume (the save's id), so the same game keeps its room.
   */
  liveGameKey(): string | null {
    if (!this.#session || !this.#config?.watchable) return null;
    return this.#gameId ?? this.#liveNonce;
  }

  /**
   * The game as the live room's header and log (`live/`): null with no game or when it is not `watchable`. `played`
   * tells a live-room worker that loads late that it missed the command it opens the room on.
   */
  liveGame(): {
    readonly gameKey: string;
    readonly game: LiveGame;
    readonly room?: string;
    readonly played?: true;
  } | null {
    const session = this.#session;
    const config = this.#config;
    const gameKey = this.liveGameKey();
    if (!session || !config || !gameKey) return null;
    return {
      gameKey,
      ...(config.room ? { room: config.room } : {}),
      ...(this.#playedSinceOpened ? { played: true as const } : {}),
      game: liveGameOf({
        writer: {
          appVersion: this.#writer.appVersion,
          contentVersion: this.#writer.contentVersion,
          ...(this.#writer.build ? { build: this.#writer.build } : {}),
        },
        config,
        createdAt: this.#createdAt,
        initialState: stripPool(session.log.initialState),
        commands: session.log.commands,
        outcome: session.state.outcome,
        checksums: this.#liveChecksums(session),
        ...(this.#lobbyRev !== undefined ? { lobbyRev: this.#lobbyRev } : {}),
        ...(this.#adjusted ? { adjusted: true } : {}),
      }),
    };
  }

  /** The replay checksums of the log so far (`"0"` the starting state), taken by replaying it from its baseline. */
  #liveChecksums(session: GameSession): Record<string, string> {
    const out: Record<string, string> = { "0": replayChecksum(session.log.initialState) };
    let state = session.log.initialState;
    for (const [index, command] of session.log.commands.entries()) {
      const result = applyCommand(state, command, depsOf(this.#config));
      if (!result.ok) break;
      state = result.state;
      if (isChecksumPosition(index + 1)) out[String(index + 1)] = replayChecksum(state);
    }
    return out;
  }

  /**
   * Epic Multiplayer: where this group stands for its pod link when the game begins or resumes, or null when the game
   * has no remote coordinator.
   */
  livePodGame(): {
    readonly groupId: string;
    readonly inboundSeq: number;
    readonly shared: SharedPodState | null;
    readonly players: number;
    readonly outbox: readonly PodOutbound[];
    readonly awaiting: boolean;
  } | null {
    const session = this.#session;
    const state = session?.state;
    if (!session || state?.pod?.coordinator !== "remote") return null;
    return {
      groupId: state.pod.groupId,
      inboundSeq: state.pod.inboundSeq,
      shared: state.pod.shared,
      players: state.startingPlayerCount,
      outbox: this.#podOutbox(session),
      awaiting: state.pod.awaiting !== undefined,
    };
  }

  /**
   * Every outbound pod event the log produced, by replaying it from its baseline: what a reloaded table host re-sends
   * to a coordinator that lacks some (the engine numbered them when they happened and a saved game keeps the log).
   */
  #podOutbox(session: GameSession): readonly PodOutbound[] {
    const out: PodOutbound[] = [];
    let state = session.log.initialState;
    for (const command of session.log.commands) {
      const result = applyCommand(state, command, depsOf(this.#config));
      if (!result.ok) break;
      state = result.state;
      out.push(...podOutboundOf(state, result.events));
    }
    return out;
  }

  /**
   * Epic Multiplayer: what the command that produced `events` told the pod (the group's outbound events, numbered by
   * the engine) and how many inbound events the group has applied now. Null with no remote coordinator.
   */
  livePod(
    events: readonly GameEvent[],
  ): { readonly outbound: readonly PodOutbound[]; readonly inboundSeq: number; readonly awaiting: boolean } | null {
    const state = this.#session?.state;
    if (state?.pod?.coordinator !== "remote") return null;
    return {
      outbound: podOutboundOf(state, events),
      inboundSeq: state.pod.inboundSeq,
      awaiting: state.pod.awaiting !== undefined,
    };
  }

  /** The `podRelease` command: ends the wait for a coordinator that is gone (recorded under the first player). */
  podReleaseCommand(): Command | null {
    const state = this.#session?.state;
    return state?.pod?.coordinator === "remote" ? { type: "podRelease", playerId: state.firstPlayerId } : null;
  }

  /** The `externalEvent` command for inbound event `sequence` of the pod coordinator (recorded under the first player). */
  podInboundCommand(sequence: number, event: PodInboundEvent): Command | null {
    const state = this.#session?.state;
    return state?.pod?.coordinator === "remote" ? inboundCommand(state, sequence, event) : null;
  }

  /** `replayChecksum` of the current state: the live stream sends one every `CHECKSUM_EVERY` commands. */
  liveChecksum(): string {
    return replayChecksum(this.#require().state);
  }

  #require(): GameSession {
    if (!this.#session) throw new Error("the engine session has not been started");
    return this.#session;
  }
}
