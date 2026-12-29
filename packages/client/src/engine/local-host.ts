/**
 * The in-thread `EngineHost`, for Vitest and for debugging without a worker.
 *
 * Its methods are async to match the interface, but they resolve on the
 * microtask queue, so a test can `await host.dispatch(...)` and read the
 * store synchronously afterwards.
 *
 * It keeps games in memory by default. Pass the same `GameStorage` to two
 * hosts and the second can resume what the first played — the in-thread
 * stand-in for "refresh the page".
 */

import { withLoadedPacks } from "../packs/game-packs.js";
import type { BasicPowerRef, Command, LegalActions, OutcomePreview, PreviewAnswers, PlayerId } from "@mc/engine";
import { nextTask } from "./preview-service.js";
import { MemoryGameStorage, type GameStorage, type SaveMeta } from "./game-storage.js";
import type {
  FilledTargets,
  CardPool,
  DispatchResult,
  EngineHost,
  EngineUpdate,
  RewindOptions,
  SavedGame,
  SessionConfig,
  UpdateListener,
} from "./host.js";
import type { RoomPlayRecord } from "./room-play.js";
import { EngineSessionCore, type Snapshot } from "./session-core.js";
import type { PaymentState } from "../view/payment-model.js";
import type { JudgedPayment } from "../view/payment-verdict.js";
import type { PlayPayment, PlayPaymentQuestion } from "@mc/engine";

export class LocalEngineHost implements EngineHost {
  readonly #core: EngineSessionCore;
  readonly #listeners = new Set<UpdateListener>();
  #cardPool: CardPool | null = null;

  constructor(storage: GameStorage = new MemoryGameStorage()) {
    this.#core = new EngineSessionCore({ storage });
  }

  async start(config: SessionConfig): Promise<EngineUpdate> {
    return this.#begin(await this.#core.start(withLoadedPacks(config)));
  }

  async resume(gameId: string): Promise<EngineUpdate> {
    return this.#begin(await this.#core.resume(gameId));
  }

  async dispatch(command: Command): Promise<DispatchResult> {
    const result = this.#core.dispatch(command);
    if (!result.ok) return { ok: false, error: result.error };
    const update = this.#hydrate(result.snapshot);
    this.#publish(update);
    return { ok: true, update };
  }

  async rewindTo(commandCount: number, options?: RewindOptions): Promise<EngineUpdate> {
    const snapshot = await this.#core.rewindTo(commandCount, options);
    const update = this.#hydrate(snapshot);
    this.#publish(update);
    return update;
  }

  async legalActions(playerId: PlayerId): Promise<LegalActions> {
    return this.#core.legalActions(playerId);
  }

  async legalTargets(playerId: PlayerId, actions: readonly BasicPowerRef[]): Promise<FilledTargets> {
    return this.#core.legalTargets(playerId, actions);
  }

  async judgePayment(playerId: PlayerId, payment: PaymentState): Promise<JudgedPayment> {
    return this.judgePaymentNow(playerId, payment);
  }

  judgePaymentNow(playerId: PlayerId, payment: PaymentState): JudgedPayment {
    return this.#core.judgePayment(playerId, payment);
  }

  async preview(command: Command, version: number, answers?: PreviewAnswers): Promise<OutcomePreview | null> {
    // In a task of its own: this host runs the engine on the calling thread, and frames draw between questions.
    await nextTask();
    return this.#core.preview(command, version, answers);
  }

  async playPayment(question: PlayPaymentQuestion, version: number): Promise<PlayPayment | null> {
    await nextTask();
    return this.#core.playPayment(question, version);
  }

  subscribe(listener: UpdateListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  async save(): Promise<SavedGame> {
    return this.#core.save();
  }

  latestSave(): Promise<SaveMeta | null> {
    return this.#core.latestSave();
  }

  activeSaves(): Promise<readonly SaveMeta[]> {
    return this.#core.activeSaves();
  }

  deleteSaves(gameIds: readonly string[]): Promise<number> {
    return this.#core.deleteSaves(gameIds);
  }

  retireSave(gameId: string): Promise<void> {
    return this.#core.retireSave(gameId);
  }

  recordRoomPlay(gameId: string, roomPlay: RoomPlayRecord): Promise<void> {
    return this.#core.recordRoomPlay(gameId, roomPlay);
  }

  listSaves(): Promise<readonly SaveMeta[]> {
    return this.#core.listSaves();
  }

  backfillSummaries(ids?: readonly string[]): Promise<number> {
    return this.#core.backfillSummaries(ids);
  }

  /** Resolves once every queued write has settled — so a test can "refresh" after it. */
  flushed(): Promise<void> {
    return this.#core.flushed();
  }

  dispose(): void {
    this.#listeners.clear();
  }

  #begin(started: { readonly cardPool: CardPool; readonly snapshot: Snapshot }): EngineUpdate {
    this.#cardPool = started.cardPool;
    const update = this.#hydrate(started.snapshot);
    this.#publish(update);
    return update;
  }

  /** Re-attaches the card pool so consumers get a complete `GameState`. */
  #hydrate(snapshot: Snapshot): EngineUpdate {
    if (!this.#cardPool) throw new Error("the engine session has not been started");
    const pool = this.#cardPool;
    return {
      version: snapshot.version,
      state: { ...snapshot.state, cardPool: this.#cardPool },
      events: snapshot.events,
      legal: snapshot.legal,
      record: snapshot.record,
      saveError: snapshot.saveError,
      config: snapshot.config,
      ...(snapshot.gameId !== undefined ? { gameId: snapshot.gameId } : {}),
      ...(snapshot.liveGid !== undefined ? { liveGid: snapshot.liveGid } : {}),
      ...(snapshot.adjusted ? { adjusted: snapshot.adjusted } : {}),
      ...(snapshot.history ? { history: snapshot.history } : {}),
      ...(snapshot.trail ? { trail: snapshot.trail } : {}),
      ...(snapshot.villainPhase
        ? {
            villainPhase: {
              startCommand: snapshot.villainPhase.startCommand,
              before: { ...snapshot.villainPhase.before, cardPool: pool },
              commands: snapshot.villainPhase.commands.map((command) => ({
                events: command.events,
                states: command.states.map(({ at, state }) => ({ at, state: { ...state, cardPool: pool } })),
                after: { ...command.after, cardPool: pool },
              })),
            },
          }
        : {}),
      ...(snapshot.states
        ? { states: snapshot.states.map(({ at, state }) => ({ at, state: { ...state, cardPool: pool } })) }
        : {}),
    };
  }

  #publish(update: EngineUpdate): void {
    for (const listener of [...this.#listeners]) listener(update);
  }
}
