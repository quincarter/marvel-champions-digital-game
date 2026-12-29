/**
 * The `EngineHost` the game uses: the engine on its own thread.
 *
 * Why a worker at all (PLAN.md Phase 4): `legalActions` took 184 ms at the 95th
 * percentile in the 4-player Ultron game, about 11 frames at 60 fps. Copying
 * the state across costs about 0.4 ms without the card pool, which travels once.
 * The main thread stays free, so tweens keep running while a command is applied.
 */

import { withLoadedPacks } from "../packs/game-packs.js";
import type { BasicPowerRef, Command, LegalActions, OutcomePreview, PreviewAnswers, PlayerId } from "@mc/engine";
import type { SaveMeta } from "./game-storage.js";
import type { RoomPlayRecord } from "./room-play.js";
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
import type { HostRequest, HostResponse } from "./protocol.js";
import type { PaymentState } from "../view/payment-model.js";
import type { JudgedPayment } from "../view/payment-verdict.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";
import { SetupError, type Snapshot } from "./session-core.js";
import { ResumeRefusalError } from "./resume-refusal.js";
import type { PlayPayment, PlayPaymentQuestion } from "@mc/engine";

type Pending = {
  readonly resolve: (response: HostResponse) => void;
  readonly reject: (error: Error) => void;
};

/**
 * Builds the worker. Kept injectable so a test can pass a fake and the app can
 * pass Vite's `new Worker(new URL("./engine.worker.js", import.meta.url), { type: "module" })`.
 */
export type WorkerFactory = () => Worker;

export class WorkerEngineHost implements EngineHost {
  readonly #worker: Worker;
  readonly #listeners = new Set<UpdateListener>();
  readonly #pending = new Map<number, Pending>();
  #nextId = 1;
  #cardPool: CardPool | null = null;
  /** The newest version published. A late reply for an older one is dropped. */
  #version = -1;
  #gameBegun: ((config: SessionConfig | null) => void) | null = null;

  constructor(factory: WorkerFactory) {
    this.#worker = factory();
    this.#worker.addEventListener("message", this.#onMessage);
    this.#worker.addEventListener("error", this.#onError);
  }

  start(config: SessionConfig): Promise<EngineUpdate> {
    return this.#begin({ kind: "start", id: this.#id(), config: withLoadedPacks(config) });
  }

  resume(gameId: string): Promise<EngineUpdate> {
    return this.#begin({ kind: "resume", id: this.#id(), gameId });
  }

  async dispatch(command: Command): Promise<DispatchResult> {
    const response = await this.#request({ kind: "dispatch", id: this.#id(), command });
    if (response.kind !== "dispatched") throw new Error(`unexpected reply ${response.kind}`);
    if (!response.result.ok) return { ok: false, error: response.result.error };
    const update = this.#hydrate(response.result.snapshot);
    this.#publish(update);
    return { ok: true, update };
  }

  async rewindTo(commandCount: number, options?: RewindOptions): Promise<EngineUpdate> {
    const response = await this.#request({
      kind: "rewindTo",
      id: this.#id(),
      commandCount,
      ...(options ? { options } : {}),
    });
    if (response.kind !== "rewound") throw new Error(`unexpected reply ${response.kind}`);
    const update = this.#hydrate(response.snapshot);
    // A rewind's whole point is a *lower* version than what's published, which `#publish`'s "drop an
    // out-of-order reply" guard would otherwise treat as stale and swallow — reset the high-water mark first,
    // the same way `#begin` does for a fresh start/resume.
    this.#version = update.version - 1;
    this.#publish(update);
    return update;
  }

  async legalActions(playerId: PlayerId): Promise<LegalActions> {
    const response = await this.#request({ kind: "legalActions", id: this.#id(), playerId });
    if (response.kind !== "legalActions") throw new Error(`unexpected reply ${response.kind}`);
    return response.actions;
  }

  async legalTargets(playerId: PlayerId, actions: readonly BasicPowerRef[]): Promise<FilledTargets> {
    const response = await this.#request({ kind: "legalTargets", id: this.#id(), playerId, actions });
    if (response.kind !== "legalTargets") throw new Error(`unexpected reply ${response.kind}`);
    return response.filled;
  }

  async judgePayment(playerId: PlayerId, payment: PaymentState): Promise<JudgedPayment> {
    const response = await this.#request({ kind: "judgePayment", id: this.#id(), playerId, payment });
    if (response.kind !== "paymentJudged") throw new Error(`unexpected reply ${response.kind}`);
    return response.judged;
  }

  async preview(command: Command, version: number, answers?: PreviewAnswers): Promise<OutcomePreview | null> {
    const response = await this.#request({
      kind: "preview",
      id: this.#id(),
      command,
      version,
      ...(answers ? { answers } : {}),
    });
    if (response.kind !== "previewed") throw new Error(`unexpected reply ${response.kind}`);
    return response.preview;
  }

  async playPayment(question: PlayPaymentQuestion, version: number): Promise<PlayPayment | null> {
    const response = await this.#request({ kind: "playPayment", id: this.#id(), question, version });
    if (response.kind !== "playPaymentRead") throw new Error(`unexpected reply ${response.kind}`);
    return response.read;
  }

  subscribe(listener: UpdateListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  async save(): Promise<SavedGame> {
    const response = await this.#request({ kind: "save", id: this.#id() });
    if (response.kind !== "save") throw new Error(`unexpected reply ${response.kind}`);
    if (!this.#cardPool) throw new Error("the engine session has not been started");
    return {
      initialState: { ...response.save.initialState, cardPool: this.#cardPool },
      commands: response.save.commands,
    };
  }

  async latestSave(): Promise<SaveMeta | null> {
    const response = await this.#request({ kind: "latestSave", id: this.#id() });
    if (response.kind !== "latestSave") throw new Error(`unexpected reply ${response.kind}`);
    return response.meta;
  }

  /** Resolves once the writes of every move made so far have settled. */
  async flushed(): Promise<void> {
    await this.#request({ kind: "flush", id: this.#id() });
  }

  async activeSaves(): Promise<readonly SaveMeta[]> {
    const response = await this.#request({ kind: "activeSaves", id: this.#id() });
    if (response.kind !== "activeSaves") throw new Error(`unexpected reply ${response.kind}`);
    return response.saves;
  }

  async retireSave(gameId: string): Promise<void> {
    const response = await this.#request({ kind: "retireSave", id: this.#id(), gameId });
    if (response.kind !== "retired") throw new Error(`unexpected reply ${response.kind}`);
  }

  async deleteSaves(gameIds: readonly string[]): Promise<number> {
    const response = await this.#request({ kind: "deleteSaves", id: this.#id(), gameIds });
    if (response.kind !== "deletedSaves") throw new Error(`unexpected reply ${response.kind}`);
    return response.deleted;
  }

  async recordRoomPlay(gameId: string, roomPlay: RoomPlayRecord): Promise<void> {
    const response = await this.#request({ kind: "recordRoomPlay", id: this.#id(), gameId, roomPlay });
    if (response.kind !== "roomPlayRecorded") throw new Error(`unexpected reply ${response.kind}`);
  }

  async listSaves(): Promise<readonly SaveMeta[]> {
    const response = await this.#request({ kind: "listSaves", id: this.#id() });
    if (response.kind !== "listSaves") throw new Error(`unexpected reply ${response.kind}`);
    return response.saves;
  }

  async backfillSummaries(ids?: readonly string[]): Promise<number> {
    const response = await this.#request({ kind: "backfillSummaries", id: this.#id(), ...(ids ? { ids } : {}) });
    if (response.kind !== "backfilled") throw new Error(`unexpected reply ${response.kind}`);
    return response.written;
  }

  /** Hands the worker a port to post the Discord presence summary to (it computes it where the state already is). */
  attachPresencePort(port: MessagePort): void {
    this.#worker.postMessage({ kind: "presencePort", id: 0, port } satisfies HostRequest, [port]);
  }

  /** Hands the worker a port to stream the game to the live-room worker over (`live/live-room-protocol.ts`). */
  attachLivePort(port: MessagePort): void {
    this.#worker.postMessage({ kind: "livePort", id: 0, port } satisfies HostRequest, [port]);
  }

  /** Called with the setup of each game this host starts or resumes (the live stream spawns its worker for a watchable one). */
  onGameBegun(listener: (config: SessionConfig | null) => void): void {
    this.#gameBegun = listener;
  }

  dispose(): void {
    this.#worker.removeEventListener("message", this.#onMessage);
    this.#worker.removeEventListener("error", this.#onError);
    for (const { reject } of this.#pending.values()) reject(new Error("the engine host was disposed"));
    this.#pending.clear();
    this.#listeners.clear();
    this.#worker.terminate();
  }

  /** Starting and resuming both answer `started`: a new card pool and a game from version 0 or N. */
  async #begin(request: HostRequest): Promise<EngineUpdate> {
    const response = await this.#request(request);
    if (response.kind !== "started") throw new Error(`unexpected reply ${response.kind}`);
    this.#cardPool = response.cardPool;
    this.#gameBegun?.(response.snapshot.config);
    // A new game (or a different one) starts its own version count.
    this.#version = -1;
    const update = this.#hydrate(response.snapshot);
    this.#publish(update);
    return update;
  }

  #id(): number {
    return this.#nextId++;
  }

  #request(request: HostRequest): Promise<HostResponse> {
    return new Promise<HostResponse>((resolve, reject) => {
      this.#pending.set(request.id, { resolve, reject });
      this.#worker.postMessage(request);
    });
  }

  readonly #onMessage = (event: MessageEvent<HostResponse>): void => {
    const response = event.data;
    // The worker's writes committed: tell device sync, which cannot hear the worker's own notifications.
    if (response.kind === "saved") {
      notifySaveDataChanged(response.reason);
      return;
    }
    // A seat holder's command, applied by the engine worker in a room (issue #881): the table moves with it.
    if (response.kind === "remoteDispatched") {
      if (this.#cardPool) this.#publish({ ...this.#hydrate(response.snapshot), remote: response.command });
      return;
    }
    const pending = this.#pending.get(response.id);
    if (!pending) return;
    this.#pending.delete(response.id);
    if (response.kind === "failed") {
      // Reconstructed from plain fields, not a cloned `SetupError` instance
      // (a class's own fields don't reliably survive structured clone) — see
      // `protocol.ts`'s `failed` reply and `session-core.ts`'s `SetupError`.
      pending.reject(
        response.code
          ? new SetupError({
              code: response.code,
              message: response.message,
              command: null,
              ...(response.illegalDecks ? { illegalDecks: response.illegalDecks } : {}),
            })
          : response.resumeRefusal
            ? new ResumeRefusalError(response.resumeRefusal)
            : new Error(response.message),
      );
    } else pending.resolve(response);
  };

  readonly #onError = (event: ErrorEvent): void => {
    const error = new Error(event.message || "the engine worker failed");
    for (const { reject } of this.#pending.values()) reject(error);
    this.#pending.clear();
  };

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

  /** Drops an update the store has already moved past (an out-of-order reply). */
  #publish(update: EngineUpdate): void {
    if (update.version < this.#version) return;
    this.#version = update.version;
    for (const listener of [...this.#listeners]) listener(update);
  }
}
