/**
 * One store, one dispatch.
 *
 * A plain TypeScript store with no Phaser imports: it holds the latest
 * read-only copy of the game and is the only thing scenes subscribe to. Every
 * command leaves through `dispatch`, which hands it to the `EngineHost`
 * (PLAN.md Phase 4). The store never decides legality and never mutates a game
 * state — it only records what the host published.
 *
 * Saved games live behind the host too: the host writes each command as it
 * lands, and `resume` asks it to replay a stored log. The store only carries
 * what the host reports about that — the game's `record` and any `saveError`.
 */

import { roomUndoOffOf } from "../view/room-strict.js";
import { seatContext } from "../view/seat-context.js";
import { heldElsewhere } from "../view/seat-gate.js";
import { t } from "../i18n/translate.js";
import { resumeRefusalOf } from "../engine/resume-refusal.js";
import { resumeRefusalText } from "../view/resume-refusal-text.js";
import {
  type ChoiceId,
  type Command,
  type EngineErrorCode,
  type GameEvent,
  type IllegalDeck,
  type LegalActions,
  type PlayerId,
  type SealedGameState,
} from "@mc/engine";
import { sealForTable } from "../view/hidden-reverse.js";
import { runBeforeResume } from "./resume-hook.js";
import { OpenQueue } from "./open-queue.js";
import { hasOffTurnAction } from "../view/highlights.js";
import { pendingBasicPowers, withFilledTargets } from "../view/pending-targets.js";
import { actingPlayer } from "../engine/acting-player.js";
import { emptyRecord, type GameRecord } from "../engine/game-record.js";
import type { SaveMeta } from "../engine/game-storage.js";
import { retainProgressOf } from "../progression/retained-progress.js";
import { guardSaveRemoval } from "./save-removal-guard.js";
import type {
  EngineHost,
  EngineUpdate,
  LegalActionsFor,
  RewindOptions,
  SavedGame,
  SessionConfig,
  VillainPhaseSeed,
} from "../engine/host.js";
import { setGamePacks } from "../content/game-deps.js";
import type { BackOutTrailEntry } from "../view/back-out.js";
import { creationEventsOf } from "../view/creation-events.js";
import { hasSchemePeaks, recordSchemePeaks } from "../view/scheme-peak-threat.js";
import type { PaymentState } from "../view/payment-model.js";
import type { JudgedPayment } from "../view/payment-verdict.js";

/**
 * Waits before each try at filling in pending targets (`SessionStore.#tryFills`): at once, then again shortly, on the
 * same state. A worker hiccup usually clears in that time.
 */
const FILL_RETRIES: readonly number[] = [0, 250, 1000];

export type SessionStatus = "idle" | "starting" | "playing" | "failed";

export interface SessionState {
  readonly status: SessionStatus;
  /** The host's command count for `game`; -1 before the first update. */
  readonly version: number;
  /**
   * The game as the table may read it: sealed (`sealForTable`), so it has no hidden pile's cards, no hidden reverse
   * and no sealed campaign value. Every engine query and preview accepts it as a `GameState`.
   */
  readonly game: SealedGameState | null;
  /** The events of the most recent command — what the Board scene animates. */
  readonly lastEvents: readonly GameEvent[];
  /**
   * The table as the most recent command had it at its villain-phase events (`EngineUpdate.states`, issue #386), for
   * the villain phase replay to draw while it is behind the engine. Empty when the command had none.
   */
  readonly lastStates: readonly { readonly at: number; readonly state: SealedGameState }[];
  /**
   * A resumed game's first state only: every event of the game so far, oldest first, so the Board's log opens with
   * the recent lines instead of empty. Empty for a new game and after the first command.
   */
  readonly resumedHistory: readonly GameEvent[];
  /**
   * The game's creation events (before its first command: the seed, the setup reveals), kept for the whole game
   * (`creationEventsOf`), so a screen opened mid-setup can build the setup log from the start (#1358). Null until seen.
   */
  readonly creationEvents: readonly GameEvent[] | null;
  /**
   * A resumed game's first state only: the last villain phase its save holds, with the commands from the one that began it,
   * for the walkthrough to come back after a reload (issue #989). Null otherwise.
   */
  readonly resumedVillainPhase: VillainPhaseSeed | null;
  /** Prefetched legal actions for the player who must act. */
  readonly legal: LegalActionsFor | null;
  /**
   * Whose side of the table the board shows. It follows whoever must act, and
   * holds on the last actor while the engine is between choices, so the board
   * doesn't blank out mid villain phase.
   */
  readonly perspectiveId: PlayerId | null;
  /**
   * The other seats that hold an Action to offer during the active player's turn (an Action ability or an Action
   * event; RRG 1.8 "Player Turn", pp. 34-35), as the engine lists them. Filled a moment after each update, and empty
   * in a one-seat game, so nothing is queried there.
   */
  readonly offTurnSeats: readonly PlayerId[];
  /**
   * The seat the board is showing on someone else's turn, or null while it shows whoever must act. Set by
   * `takeOffTurnSeat`; `legal` and `perspectiveId` then belong to that seat. Every new update clears it.
   */
  readonly offTurnSeat: PlayerId | null;
  /**
   * The seat the board is showing only to be looked at (PEEK AT TABLE's seat picker, a teammate's View in the team
   * rail), or null. One person plays every seat, so a teammate's hand is theirs to read. Nothing else moves:
   * `perspectiveId` and `legal` stay the acting seat's, and nothing is sent as the looked-at seat. Cleared by
   * `endSeatPeek` and by every update.
   */
  readonly peekSeat: PlayerId | null;
  /**
   * True while a command is in flight. The game is turn-based, so locking board
   * input here is invisible, and tweens keep running on the free main thread.
   */
  readonly inFlight: boolean;
  /** The last rejection or host failure, for the advisory banner. Cleared on the next success. */
  readonly error: string | null;
  /**
   * Set when `start`/`resume` failed with `illegal_deck` (`SetupError`,
   * `engine/session-core.ts`) — which seat, and why, so a caller (Title) can
   * route the player to fix that specific deck instead of only showing
   * `error`'s flattened text. Null for every other failure, and cleared on the
   * next attempt.
   */
  readonly setupError: { readonly code: EngineErrorCode; readonly illegalDecks: readonly IllegalDeck[] } | null;
  /** The game so far, as the host folded it from every command. What Game Over reports. */
  readonly record: GameRecord;
  /**
   * Set once the host could not save. Unlike `error` this is not cleared by the
   * next command: the game may no longer survive a refresh, and that stays true.
   */
  readonly saveError: string | null;
  /** The setup the current game came from, whether it was started or resumed. What a rematch reuses. */
  readonly config: SessionConfig | null;
  /** The id the current game is stored under (null before a game or when it isn't saved): what device sync must not overwrite. */
  readonly gameId: string | null;
  /** The live room's admission id for the current game (`gidOfGame`), null when it is not streamed or before a game. */
  readonly liveGid: string | null;
  /**
   * Every command this store has dispatched since the game started or was resumed, one entry per command, in
   * order — what `view/back-out.ts`'s `backOutTargetOf` reads to decide whether "Back out" applies to the choice
   * on screen right now. Reset to empty on `start`; on `resume` it is rebuilt from the replay (each
   * command's events and RNG draw counts, `EngineUpdate.trail`), so it is as long as `version` and as accurate as a
   * live game's (its turn boundaries and reveals stop Undo just the same). Truncated, not reset, by `rewindTo` itself, to the same length as the
   * rewound command count, so a second back-out right after the first still has an accurate trail.
   */
  readonly commandTrail: readonly BackOutTrailEntry[];
  /**
   * The players stepped outside the rules in this game: a Manual adjust, or an Undo past a reveal (`SaveMeta.adjusted`,
   * issue #791). The game no longer counts toward achievements or stats, and the Pause menu says so.
   */
  readonly adjusted: boolean;
}

const INITIAL: SessionState = {
  status: "idle",
  version: -1,
  game: null,
  lastEvents: [],
  lastStates: [],
  resumedHistory: [],
  creationEvents: null,
  resumedVillainPhase: null,
  legal: null,
  perspectiveId: null,
  offTurnSeats: [],
  offTurnSeat: null,
  peekSeat: null,
  inFlight: false,
  error: null,
  setupError: null,
  record: emptyRecord(),
  saveError: null,
  config: null,
  gameId: null,
  liveGid: null,
  commandTrail: [],
  adjusted: false,
};

export type SessionListener = (state: SessionState) => void;

export class SessionStore {
  #state: SessionState = INITIAL;
  readonly #listeners = new Set<SessionListener>();
  readonly #host: EngineHost;
  readonly #unsubscribeHost: () => void;
  /** The host's prefetched legal actions for whoever must act, kept while the board shows an off-turn seat. */
  #activeLegal: LegalActionsFor | null = null;
  /** Opens one game at a time, in the order asked (`store/open-queue.ts`). */
  readonly #opens = new OpenQueue();
  /** How many opens have been asked, counted the moment each is asked: a caller holding one open's number can tell a newer open came. */
  #openCount = 0;
  /** How many opens reached the host (`#enter`). */
  #enteredCount = 0;

  constructor(host: EngineHost) {
    this.#host = host;
    this.#unsubscribeHost = host.subscribe((update) => this.#absorb(update));
  }

  get state(): SessionState {
    return this.#state;
  }

  /**
   * The number of opens asked so far (a start, a resume, an open), counted when asked, not when they reach the host. A caller
   * that does several steps on the session after its own open (`guide/start-tutorial.ts`) notes it before asking and stops once
   * a newer open has changed it (#1106 review): the game on the session is then not its own.
   */
  get openCount(): number {
    return this.#openCount;
  }

  /** The number of opens that reached the host (each one replaced the game on the session). */
  get enteredCount(): number {
    return this.#enteredCount;
  }

  /**
   * True when an open asked after the `n`th (`openCount` read before asking) is still wanted and not yet done, or one asked
   * since has reached the host: the session is, or is about to be, someone else's. An aborted newer open counts for nothing.
   */
  openedSince(n: number, entered: number): boolean {
    return this.#enteredCount !== entered || this.#opens.liveAfter(n);
  }

  /**
   * Hands the current state to every subscriber again, unchanged, so each rebuilds what it derives from it. For a change
   * outside the game that alters how the state is drawn: a language switch (`language-change.ts`).
   */
  republish(): void {
    this.#set(this.#state);
  }

  /** Subscribes and immediately delivers the current state. Returns an unsubscribe. */
  subscribe(listener: SessionListener): () => void {
    this.#listeners.add(listener);
    listener(this.#state);
    return () => this.#listeners.delete(listener);
  }

  start(config: SessionConfig, options: { readonly signal?: AbortSignal } = {}): Promise<boolean> {
    return this.#begin(
      async () => undefined,
      () => this.#host.start(config),
      options.signal,
    );
  }

  /**
   * Picks a saved game back up. A save that no longer replays fails here with
   * the host's reason, and the host has already retired it, so it isn't offered again.
   */
  resume(gameId: string, options: { readonly sync?: boolean; readonly signal?: AbortSignal } = {}): Promise<boolean> {
    // Device sync is the open's cancellable preparation: a resume whose visit ends, or that a newer open supersedes, gives up
    // mid-sync and frees the queue at once (`store/open-queue.ts`). Device sync pulls in a newer copy of this game first
    // (`store/resume-hook.ts`); a no-op when sync is off. A reload resume skips it (`sync: false`): this device's save is the one that was being played, and single player never waits on the network.
    return this.#begin(
      async () => {
        if (options.sync !== false) await runBeforeResume(gameId);
      },
      () => this.#host.resume(gameId),
      options.signal,
    );
  }

  /**
   * Shows what the host holds already, without syncing or picking anything up: a replay's first position
   * (`replay/replay-mode.ts`), where `resume`'s device sync would only cost a round trip for a game nobody is playing.
   */
  open(): Promise<boolean> {
    return this.#begin(
      async () => undefined,
      () => this.#host.resume(""),
    );
  }

  /**
   * Every open asked so far and not yet at the host gives up: the session is being handed to another store (a seat, a
   * replay, `session.ts`'s `swapSessionHost`), so a resume still syncing for a screen that is gone must not land later.
   */
  supersedeOpens(): void {
    this.#opens.supersedeAll();
  }

  /** The saved game to offer as "Continue", or null. A storage failure is treated as "none". */
  async latestSave(): Promise<SaveMeta | null> {
    try {
      return await this.#host.latestSave();
    } catch {
      return null;
    }
  }

  /**
   * Continue's game and the in-progress list in one read, and whether storage failed (#871): Title says the saves
   * didn't load rather than showing a player with no games, which is what `latestSave` and `activeSaves` answer then.
   */
  async titleSaves(): Promise<{
    readonly latest: SaveMeta | null;
    readonly games: readonly SaveMeta[];
    readonly failed: boolean;
  }> {
    try {
      const [latest, games] = await Promise.all([this.#host.latestSave(), this.#host.activeSaves()]);
      return { latest, games, failed: false };
    } catch {
      return { latest: null, games: [], failed: true };
    }
  }

  /** Every resumable game in progress, newest first, without guided lesson saves (the title's list). A storage failure is "none". */
  async activeSaves(): Promise<readonly SaveMeta[]> {
    try {
      return await this.#host.activeSaves();
    } catch {
      return [];
    }
  }

  /** Drops a game from the in-progress list ("abandoned"; it counts as played). Rejects when the write fails. */
  retireSave(gameId: string): Promise<void> {
    return this.#host.retireSave(gameId);
  }

  /**
   * Deletes finished games from the history for good (Past games' "Remove from history", #1159). Resolves to how many
   * went; rejects when the write fails. What the games earned is kept first (`progression/retained-progress.ts`; the
   * owner, 2026-12-09): they leave the history and the stats, never the unlocks, champion points or achievements. When
   * those rows cannot be written, nothing is deleted. Device sync is paused around it (`save-removal-guard.ts`): no
   * sync run snapshots or applies between the rows being written and the games being deleted.
   */
  deleteSaves(gameIds: readonly string[]): Promise<number> {
    return guardSaveRemoval(async () => {
      const wanted = new Set(gameIds);
      const doomed = (await this.#host.listSaves()).filter((meta) => wanted.has(meta.id));
      const kept = retainProgressOf(doomed);
      if (kept !== "kept") throw new Error(t("pastGames.remove.keepFailed"));
      return this.#host.deleteSaves(gameIds);
    }, gameIds);
  }

  /**
   * Fills in the card numbers of games finished before this build recorded them (`engine/summary-backfill.ts`), in
   * the engine worker. Resolves to how many games were written; a failure writes nothing and resolves to 0.
   */
  async backfillSummaries(ids?: readonly string[]): Promise<number> {
    try {
      return await this.#host.backfillSummaries(ids);
    } catch {
      return 0;
    }
  }

  /** Every saved game (W9's per-deck record and last played, `view/results-history.ts`). A storage failure is treated as "none recorded". */
  async listSaves(): Promise<readonly SaveMeta[]> {
    try {
      return await this.#host.listSaves();
    } catch {
      return [];
    }
  }

  /**
   * The single door out. A rejected command is reported and changes nothing —
   * the engine is the judge, so the client shows its message rather than
   * second-guessing it.
   */
  async dispatch(command: Command): Promise<boolean> {
    if (this.#state.inFlight) return false;
    // A room game (#881): nothing is answered for a hero whose seat this device does not act for, whatever screen asks
    // (the board, setup, the villain phase). Concede is the one command that is the table's, not a hero's.
    const room = seatContext();
    if (room && command.type !== "concede" && heldElsewhere(room.room, command.playerId, room.seatGame)) {
      this.#set({ ...this.#state, error: t("seat.refusal.notYourTurn") });
      return false;
    }
    this.#set({ ...this.#state, inFlight: true });
    // The game this command was sent to: an open that enters after it (`#enter`) replaces the session, and this command's
    // late answer (a rejection, a failure or a success) must write nothing onto that game, trail and flags included.
    const entered = this.#enteredCount;
    try {
      const drawsBefore = this.#state.game?.rng.draws;
      const result = await this.#host.dispatch(command);
      if (this.#enteredCount !== entered) return false;
      if (!result.ok) {
        this.#set({ ...this.#state, inFlight: false, error: result.error.message });
        return false;
      }
      const drawsAfter = this.#state.game?.rng.draws;
      // A room guest's move that landed inside a catch-up batch already came with the batch's whole trail (#1017):
      // appending it again would put the trail one past the version, and every trail index after it one command off.
      if (this.#state.commandTrail.length >= this.#state.version) return true;
      // The host's update already landed through #absorb, which cleared inFlight; append this command to the
      // trail after, so it lines up with `commandTrail.length === version` the same way `#absorb` already holds.
      this.#set({
        ...this.#state,
        commandTrail: [
          ...this.#state.commandTrail,
          {
            playerId: command.playerId,
            command,
            events: result.update.events,
            ...(drawsBefore !== undefined && drawsAfter !== undefined
              ? { rngDraws: { before: drawsBefore, after: drawsAfter } }
              : {}),
          },
        ],
      });
      return true;
    } catch (cause) {
      if (this.#enteredCount !== entered) return false;
      this.#set({ ...this.#state, inFlight: false, status: "failed", error: message(cause) });
      return false;
    }
  }

  /**
   * Answers the open choice. Issued as the player the engine names, never as
   * "the human", so a multi-handed solo game's command log is identical to the
   * same game played by four people (PLAN.md Phase 4, hero seats).
   */
  async resolveChoice(selectedOptionIds: readonly string[]): Promise<boolean> {
    const choice = this.#state.game?.pendingChoice;
    if (!choice) return false;
    return this.dispatch({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId as ChoiceId,
      selectedOptionIds,
    });
  }

  save(): Promise<SavedGame> {
    return this.#host.save();
  }

  /**
   * "Back out" (`view/back-out.ts`): truncates the command log to its first `commandCount` commands and adopts the
   * state that leaves the game in. Forces the update through even though its `version` is *lower* than the one
   * already showing — `#absorb`'s own out-of-order guard exists for a stale worker reply racing a newer command,
   * which is never what this is: the caller (the choice scene's Back out button) has already checked this rewind
   * is legal (`view/back-out.ts`'s own rule) before ever calling this.
   */
  async rewindTo(commandCount: number, options?: RewindOptions): Promise<boolean> {
    if (this.#state.inFlight) return false;
    // A strict room's game, or one whose Undo is Off, takes nothing back (`view/room-strict.ts`); the engine host refuses it too.
    if (roomUndoOffOf(this.#state.config)) return false;
    this.#set({ ...this.#state, inFlight: true });
    try {
      // Worked out from this version: a seat's command the engine applied since (not yet absorbed here) refuses it.
      const update = await this.#host.rewindTo(commandCount, {
        ...options,
        fromVersion: options?.fromVersion ?? this.#state.version,
      });
      // The trail has one entry per command dispatched so far, in the same order `commandTrail.length ===
      // version` already holds elsewhere in this class — truncating it to the rewound version keeps that true.
      this.#absorb(update, { force: true, commandTrail: this.#state.commandTrail.slice(0, update.version) });
      return true;
    } catch (cause) {
      this.#set({ ...this.#state, inFlight: false, error: message(cause) });
      return false;
    }
  }

  dispose(): void {
    this.#updateEpoch++;
    this.#seatRequest++;
    this.#pendingSeat = null;
    this.#unsubscribeHost();
    this.#listeners.clear();
  }

  /** Counts seat changes (taking a seat off turn, a peek, Back): a seat request answered after a newer one is dropped. */
  #seatRequest = 0;
  /**
   * Counts every engine update and session start (`#absorb`, `#begin`): the engine's own version can repeat across a
   * new game, a resume or an Undo, so a late answer is matched to the update it was asked under by this instead.
   */
  #updateEpoch = 0;
  /** Counts every change of the seat shown (a peek, an off-turn take, the turn passing): `seatChanges`. */
  #seatChanges = 0;
  /** `holdTargetsForTest`'s delay and failures, for `#fetchFilled`; dropped with the update it was set on. */
  #testFill: { delayMs: number; failures: number } | null = null;
  /** The "try again" message `#tryFills` put up, while it is still owed a clearing. */
  #fillFailedShown: string | null = null;
  /** The update whose basic powers are being filled in (`#fillPendingTargets`), and the try still running. */
  #fill: {
    readonly epoch: number;
    readonly version: number;
    readonly legal: LegalActionsFor;
    readonly running: Promise<boolean> | null;
  } | null = null;
  /** The seat a take is waiting on the host for, or null (#1079 review): the board cancels it, or holds input, while set. */
  #pendingSeat: PlayerId | null = null;
  /** The request and update a waiting take belongs to: a newer seat change or update leaves it no longer waiting. */
  #pendingAt = { request: -1, epoch: -1 };

  /** Whether a seat take is still waiting on the host's answer. */
  get seatTakePending(): boolean {
    return (
      this.#pendingSeat !== null &&
      this.#pendingAt.request === this.#seatRequest &&
      this.#pendingAt.epoch === this.#updateEpoch
    );
  }

  /** Drops a seat take still waiting on the host, so its answer changes nothing. True when one was waiting. */
  cancelSeatTake(): boolean {
    if (!this.seatTakePending) return false;
    this.#pendingSeat = null;
    this.#seatRequest++;
    return true;
  }

  /**
   * Shows another seat's side of the table during the active player's turn, with that seat's legal Actions
   * (`notYourTurn`). Only a seat `offTurnSeats` named; the next update puts the board back on whoever must act.
   */
  async takeOffTurnSeat(playerId: PlayerId): Promise<boolean> {
    const { game, version } = this.#state;
    if (!game || this.#state.inFlight || !this.#state.offTurnSeats.includes(playerId)) return false;
    // In a room, only a hero this device holds right now (#1019 review).
    const room = seatContext();
    if (room && heldElsewhere(room.room, playerId, room.seatGame)) return false;
    // The latest seat change wins (#1079 review): a quick second press, for this hero or another, a peek or a Back, a
    // cancel, a new update or game, or the seat changing hands in a room while the host works out this one's actions,
    // each leaves a late answer here with nothing to change. Everything is checked again just before the commit.
    const request = ++this.#seatRequest;
    const epoch = this.#updateEpoch;
    this.#pendingSeat = playerId;
    this.#pendingAt = { request, epoch };
    const current = (): boolean => request === this.#seatRequest && epoch === this.#updateEpoch;
    let actions: Awaited<ReturnType<EngineHost["legalActions"]>>;
    try {
      actions = await this.#host.legalActions(playerId);
    } catch {
      if (current()) {
        this.#pendingSeat = null;
        this.advise("Couldn't open that hero's side of the table. Try again.");
      }
      return false;
    }
    if (!current()) return false;
    this.#pendingSeat = null;
    if (this.#state.version !== version || this.#state.game === null || !hasOffTurnAction(actions)) return false;
    if (this.#state.inFlight || this.#state.offTurnSeat !== null || !this.#state.offTurnSeats.includes(playerId)) {
      return false;
    }
    const roomNow = seatContext();
    if (roomNow && heldElsewhere(roomNow.room, playerId, roomNow.seatGame)) return false;
    this.#set({
      ...this.#state,
      offTurnSeat: playerId,
      peekSeat: null,
      perspectiveId: playerId,
      legal: { playerId, actions },
    });
    return true;
  }

  /**
   * Shows another seat's side of the table to look at, hand and all, without acting for it (`peekSeat`). The seat the
   * board belongs to (`perspectiveId`) is the way back: peeking at it ends the peek.
   */
  peekAtSeat(playerId: PlayerId): boolean {
    const { game, perspectiveId } = this.#state;
    if (!game || !game.players.some((player) => player.playerId === playerId)) return false;
    if (playerId === perspectiveId) {
      this.endSeatPeek();
      return true;
    }
    if (this.#state.peekSeat !== playerId) {
      this.#seatRequest++;
      this.#set({ ...this.#state, peekSeat: playerId });
    }
    return true;
  }

  /**
   * A refusal worked out before anything was sent (a pick the engine would refuse with nothing paid), shown on the
   * advisory banner as a refused command's message is. Cleared on the next success, like any other.
   */
  advise(message: string): void {
    this.#set({ ...this.#state, error: message });
  }

  /** Back to the seat the board belongs to, from any looked-at seat. */
  endSeatPeek(): void {
    if (this.#state.peekSeat === null) return;
    this.#seatRequest++;
    this.#set({ ...this.#state, peekSeat: null });
  }

  /**
   * The engine's verdict on a pay step's picks (issue #258), judged where the engine runs: off the main thread on the
   * worker host. Tagged with the version it was judged at, so a caller can drop one the game has moved past.
   */
  judgePayment(playerId: PlayerId, payment: PaymentState): Promise<JudgedPayment> {
    return this.#host.judgePayment(playerId, payment);
  }

  /** The same verdict at once, when the host runs the engine on this thread (tests, dev states); null otherwise. */
  judgePaymentNow(playerId: PlayerId, payment: PaymentState): JudgedPayment | null {
    return this.#host.judgePaymentNow?.(playerId, payment) ?? null;
  }

  /** Back to whoever must act, with the legal actions the host prefetched for them. */
  leaveOffTurnSeat(): void {
    const { game, offTurnSeat } = this.#state;
    if (!game || offTurnSeat === null) return;
    this.#seatRequest++;
    this.#set({
      ...this.#state,
      offTurnSeat: null,
      peekSeat: null,
      perspectiveId: actingPlayer(game) ?? game.firstPlayerId,
      legal: this.#activeLegal,
    });
  }

  /**
   * Opens a game (a start, a resume) through the open queue (`store/open-queue.ts`): one at a time, in the order asked. `signal`
   * cancels an open that has not reached the host, and a newer open supersedes it; either way it gives up at once, even in the
   * middle of its device sync, and returns false without touching the session (it is not reset, "starting" is not shown), so
   * the game a newer open or the player already has is left exactly as it was. Once the host call has begun it cannot be
   * cancelled. Resolves true when this open reached the host, false when it opened nothing: a caller must then not read
   * the session as its own game (#1106 review).
   */
  #begin(prepare: () => Promise<void>, open: () => Promise<EngineUpdate>, signal?: AbortSignal): Promise<boolean> {
    this.#openCount++;
    return this.#opens.run(prepare, () => this.#enter(open), signal);
  }

  /** One open at the host (`#begin`): resets the session, opens, and records the answer. */
  async #enter(open: () => Promise<EngineUpdate>): Promise<void> {
    this.#enteredCount++;
    this.#updateEpoch++;
    this.#pendingSeat = null;
    this.#set({ ...INITIAL, status: "starting" });
    try {
      await open();
      this.#set({ ...this.#state, status: "playing" });
    } catch (cause) {
      const refusal = resumeRefusalOf(cause);
      this.#set({
        ...this.#state,
        status: "failed",
        // A game another build wrote, left untouched: said in the player's language, by what it is (#1523).
        error: refusal ? resumeRefusalText(refusal) : message(cause),
        setupError: setupFailureOf(cause),
      });
    }
  }

  /**
   * A command a seat holder proposed and the engine applied (issue #881) never went through `dispatch`, so its trail
   * entry is added here: `commandTrail.length === version` stays true, which Undo's target counts read.
   */
  #withRemote(
    trail: readonly BackOutTrailEntry[],
    update: EngineUpdate,
    before: SessionState["game"],
  ): readonly BackOutTrailEntry[] {
    const command = update.remote;
    if (!command) return trail;
    return [
      ...trail,
      {
        playerId: command.playerId,
        command,
        events: update.events,
        ...(before ? { rngDraws: { before: before.rng.draws, after: update.state.rng.draws } } : {}),
      },
    ];
  }

  /**
   * Notes the most threat each scheme has held on every table this update brings (`view/scheme-peak-threat.ts`), before
   * anything draws one. This store's own command joins the trail only after its update lands, so its events come last.
   * A replay or a watched game keeps no trail: a seek brings the whole log so far, and a step goes on from the last
   * table.
   */
  #recordSchemePeaks(
    update: EngineUpdate,
    game: SealedGameState,
    creation: readonly GameEvent[] | null,
    trail: readonly BackOutTrailEntry[],
  ): void {
    const phase = update.villainPhase;
    const phaseEnd = phase ? phase.startCommand + phase.commands.length : 0;
    const states = update.states ?? [];
    // The next command of the game on the table: only its own events are new.
    const before = update.version === this.#state.version + 1 ? this.#state.game : null;
    const resumes = update.history || update.trail || phase || update.rewound;
    if (before && !resumes && hasSchemePeaks(before)) {
      recordSchemePeaks([{ events: update.events, states, after: game }], before);
      return;
    }
    if (update.history && !update.trail) {
      recordSchemePeaks([{ events: update.history }, { events: update.events, states, after: game }]);
      return;
    }
    if (update.version > 0 && trail.length < update.version - 1) {
      recordSchemePeaks([{ events: update.events, states, after: game }], before);
      return;
    }
    // The table a resumed villain phase opens on, before its first command: the replay draws that one too.
    const opens = (command: number) => (phase?.startCommand === command ? { after: phase.before } : {});
    recordSchemePeaks([
      { events: creation ?? [], ...opens(0) },
      ...trail.map(({ events }, index) => {
        const seeded = phase && index >= phase.startCommand && index < phaseEnd;
        if (seeded) return phase.commands[index - phase.startCommand]!;
        return index === update.version - 1 ? { events, states } : { events, ...opens(index + 1) };
      }),
      ...(update.version > 0 && trail.length < update.version ? [{ events: update.events, states }] : []),
      { events: [], after: game },
    ]);
  }

  #absorb(
    update: EngineUpdate,
    options: { readonly force?: boolean; readonly commandTrail?: readonly BackOutTrailEntry[] } = {},
  ): void {
    // An out-of-order reply for an older command must never overwrite newer state — except a forced absorb
    // (`rewindTo`'s own doc comment), whose entire point is going backwards.
    if (!options.force && !update.rewound && update.version < this.#state.version) return;
    const toAct = actingPlayer(update.state);
    this.#activeLegal = update.legal;
    this.#testFill = null;
    // A new update ends any seat take still waiting (the board goes back on whoever must act).
    this.#updateEpoch++;
    this.#pendingSeat = null;
    // Sealed again here, whatever host produced the update: idempotent.
    const game = sealForTable(update.state);
    const creationEvents = creationEventsOf(update, this.#state.creationEvents);
    // A resumed game's first update carries the replayed commands' own trail, so `commandTrail.length === version`
    // holds from the first frame and a trail index is always a command count (`rewindTo`'s argument).
    const commandTrail =
      options.commandTrail ?? update.trail ?? this.#withRemote(this.#state.commandTrail, update, this.#state.game);
    this.#recordSchemePeaks(update, game, creationEvents, commandTrail);
    this.#set({
      status: "playing",
      version: update.version,
      game,
      lastEvents: update.events,
      lastStates: update.states ?? [],
      resumedHistory: update.history ?? [],
      creationEvents,
      resumedVillainPhase: update.villainPhase ?? null,
      legal: update.legal,
      perspectiveId: toAct ?? this.#state.perspectiveId ?? update.state.firstPlayerId,
      offTurnSeats: [],
      offTurnSeat: null,
      peekSeat: null,
      // A seat holder's command lands while this host's own dispatch is still out: that one clears the flag when it returns.
      inFlight: update.remote ? this.#state.inFlight : false,
      error: null,
      setupError: null,
      record: update.record,
      saveError: update.saveError,
      config: update.config,
      gameId: update.gameId !== undefined ? update.gameId : this.#state.gameId,
      liveGid: update.liveGid ?? null,
      commandTrail,
      adjusted: update.adjusted === true,
    });
    void this.#findOffTurnSeats(update, this.#updateEpoch);
    void this.#fillPendingTargets(update, this.#updateEpoch);
  }

  /**
   * Fills in the basic attacks and thwarts the update listed with only their first legal target (#1365): their buttons
   * show as loading until this lands. A host without `legalTargets`, or an answer that does not fit, is answered with
   * the whole list instead, and so is a fill that fails. A failed try is tried again on the same state (`FILL_RETRIES`),
   * and only once every try fails is the player told; a press on Attack or Thwart then tries again
   * (`pendingTargets`). A reply for an older update is dropped. Settles true once the list on show has no pending
   * entry for this update.
   */
  #fillPendingTargets(update: EngineUpdate, epoch: number): Promise<boolean> {
    const legal = update.legal;
    if (!legal || pendingBasicPowers(legal.actions).length === 0) return Promise.resolve(true);
    const run = this.#tryFills({ legal, version: update.version, epoch });
    this.#fill = { epoch, version: update.version, legal, running: run };
    void run.then(() => {
      if (this.#fill?.running === run) this.#fill = { ...this.#fill, running: null };
    });
    return run;
  }

  /**
   * Test and screenshot hook only (`__mcBoardDebug.holdTargets`): puts the acting seat's basic attacks and thwarts back
   * to pending, as the engine lists them for a moment after an update, and fills them in for real through the host,
   * each try after `delayMs` and the first `failures` tries failing. False when no basic power has a target to hold.
   */
  holdTargetsForTest(options: { readonly delayMs?: number; readonly failures?: number } = {}): boolean {
    const legal = this.#state.legal;
    if (!legal || legal.actions.kind !== "turn" || legal !== this.#activeLegal) return false;
    const held = legal.actions.legal.map((entry) =>
      (entry.action.kind === "basicAttack" || entry.action.kind === "basicThwart") && entry.targets.length > 0
        ? { ...entry, targets: entry.targets.slice(0, 1), blockedTargets: [], targetsPending: true as const }
        : entry,
    );
    if (!held.some((entry) => entry.targetsPending)) return false;
    const heldLegal: LegalActionsFor = { ...legal, actions: { ...legal.actions, legal: held } };
    this.#testFill = { delayMs: options.delayMs ?? 0, failures: options.failures ?? 0 };
    this.#activeLegal = heldLegal;
    this.#set({ ...this.#state, legal: heldLegal });
    void this.#fillPendingTargets(
      { version: this.#state.version, legal: heldLegal } as EngineUpdate,
      this.#updateEpoch,
    );
    return true;
  }

  /**
   * The current update's fill, for a press on Attack or Thwart while their targets load (`scenes/board/controller.ts`):
   * the one still running, or a fresh try on the same state when the last one failed. True once the list on show is
   * filled in; false when it could not be, or the game moved on first.
   */
  /**
   * How many times the seat shown has changed (a peek at a teammate, an off-turn take or leave, the acting seat moving
   * on). A press kept while targets load is dropped if this moved, even when the same seat is shown again (#1365).
   */
  get seatChanges(): number {
    return this.#seatChanges;
  }

  pendingTargets(): Promise<boolean> {
    const fill = this.#fill;
    const shown = this.#state.legal;
    if (!shown || pendingBasicPowers(shown.actions).length === 0) return Promise.resolve(true);
    if (!fill || fill.epoch !== this.#updateEpoch || this.#activeLegal !== fill.legal) return Promise.resolve(false);
    if (fill.running) return fill.running;
    const run = this.#tryFills({ legal: fill.legal, version: fill.version, epoch: fill.epoch });
    this.#fill = { ...fill, running: run };
    void run.then(() => {
      if (this.#fill?.running === run) this.#fill = { ...this.#fill, running: null };
    });
    return run;
  }

  async #tryFills(base: {
    readonly legal: LegalActionsFor;
    readonly version: number;
    readonly epoch: number;
  }): Promise<boolean> {
    for (const [attempt, wait] of FILL_RETRIES.entries()) {
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      if (base.epoch !== this.#updateEpoch || this.#activeLegal !== base.legal) return false;
      const actions = await this.#fetchFilled(base);
      if (base.epoch !== this.#updateEpoch || this.#activeLegal !== base.legal) return false;
      if (actions === "moved") return false;
      if (actions) {
        const whole = { playerId: base.legal.playerId, actions };
        this.#activeLegal = whole;
        this.#testFill = null;
        // The "try again" message goes once the targets are in, whichever seat is shown now.
        const error = this.#fillFailedShown && this.#state.error === this.#fillFailedShown ? null : this.#state.error;
        this.#fillFailedShown = null;
        // Only the list on show for the acting seat changes: an off-turn seat or a peek keeps its own.
        const shown = this.#state.legal === base.legal ? whole : this.#state.legal;
        if (shown !== this.#state.legal || error !== this.#state.error)
          this.#set({ ...this.#state, legal: shown, error });
        return true;
      }
      if (attempt === FILL_RETRIES.length - 1) {
        // Kept as shown, in the language of the moment, so a later success clears exactly this message.
        this.#fillFailedShown = t("board.targetsFailed");
        this.advise(this.#fillFailedShown);
      }
    }
    return false;
  }

  /** One try: the filled list, null when both queries failed, or "moved" when the host has a newer state. */
  async #fetchFilled(base: {
    readonly legal: LegalActionsFor;
    readonly version: number;
  }): Promise<LegalActions | null | "moved"> {
    const asked = pendingBasicPowers(base.legal.actions);
    const test = this.#testFill;
    if (test) {
      if (test.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, test.delayMs));
      if (test.failures > 0) {
        test.failures--;
        return null;
      }
    }
    if (this.#host.legalTargets) {
      try {
        const filled = await this.#host.legalTargets(base.legal.playerId, asked);
        // The host has moved on: the newer update brings its own list.
        if (filled.version !== base.version) return "moved";
        const actions = withFilledTargets(base.legal.actions, asked, filled.entries);
        if (actions) return actions;
      } catch {
        // Fall through to the whole list.
      }
    }
    try {
      return await this.#host.legalActions(base.legal.playerId);
    } catch {
      return null;
    }
  }

  /** The update whose other seats are still being asked for their Actions. */
  #seatsAsked: number | null = null;

  /** Whether `offTurnSeats` for this update is still on its way (the Board's motion waits to build until it is in). */
  get offTurnSeatsPending(): boolean {
    return this.#seatsAsked === this.#updateEpoch;
  }

  /**
   * Asks the engine which other seats hold an Action during the active player's turn. A one-seat game, a pending
   * choice or any step but a player turn asks nothing. A reply for an older update is dropped.
   */
  async #findOffTurnSeats(update: EngineUpdate, epoch: number): Promise<void> {
    const { state } = update;
    const { step } = state;
    if (state.outcome || state.pendingChoice || state.players.length < 2) return;
    if (step.phase !== "player" || step.kind !== "turn") return;
    const found: PlayerId[] = [];
    this.#seatsAsked = epoch;
    try {
      for (const player of state.players) {
        if (player.playerId === step.activePlayerId || player.eliminated) continue;
        if (hasOffTurnAction(await this.#host.legalActions(player.playerId))) found.push(player.playerId);
      }
    } catch {
      return;
    } finally {
      if (this.#seatsAsked === epoch) this.#seatsAsked = null;
    }
    if (this.#updateEpoch !== epoch || this.#state.offTurnSeat !== null || found.length === 0) return;
    // Every seat the engine says holds an Action, whoever holds it in a room: who may press Act is the room's to say,
    // and it changes without an engine update (a take-over, a seat given back), so it is read where Act is drawn and
    // pressed (`seatsHere`, `takeOffTurnSeat`).
    this.#set({ ...this.#state, offTurnSeats: found });
  }

  #set(next: SessionState): void {
    const before = this.#state;
    if (
      next.perspectiveId !== before.perspectiveId ||
      next.offTurnSeat !== before.offTurnSeat ||
      next.peekSeat !== before.peekSeat
    ) {
      this.#seatChanges++;
    }
    this.#state = next;
    // The game on the table's own packs, which every in-game screen reads its deps and cards through (`content/game-deps.ts`).
    setGamePacks(next.config?.packs);
    for (const listener of [...this.#listeners]) listener(next);
  }
}

const message = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause));

/**
 * Duck-typed rather than an `instanceof SetupError` check: a worker-hosted
 * game rejects with a plain reconstructed `SetupError` (`worker-host.ts`), but
 * the store shouldn't have to import `engine/session-core.js` to recognize it
 * — its own `code`/`illegalDecks` shape is all that matters here.
 */
function setupFailureOf(cause: unknown): SessionState["setupError"] {
  if (!cause || typeof cause !== "object") return null;
  const code = (cause as { code?: unknown }).code;
  const illegalDecks = (cause as { illegalDecks?: unknown }).illegalDecks;
  if (typeof code !== "string" || !Array.isArray(illegalDecks) || illegalDecks.length === 0) return null;
  return { code: code as EngineErrorCode, illegalDecks: illegalDecks as readonly IllegalDeck[] };
}
