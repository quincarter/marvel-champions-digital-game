/**
 * A dev-only `EngineHost` that plays from a `GameState` someone else built, in the page's own thread.
 *
 * The app's host builds every game from a `SessionConfig`, and the campaign is not registered in the client yet, so
 * there is no menu path to a game with a mission area (docs/phase7-wave8.md). A dev jump (`scenes/boot.ts`,
 * `?screen=board&fixture=mission`) builds the state with the cards package's own test builder and hands it here. It is
 * reached only through a dynamic import behind `__MC_TEST_HOOKS__`, so a production build never pulls it in. It keeps
 * no storage: nothing here saves, resumes or rewinds.
 */

import {
  legalActions as queryLegalActions,
  preview as previewCommand,
  type OutcomePreview,
  type PreviewAnswers,
  sessionApply,
  startSession,
  type Command,
  type EngineDeps,
  type EventState,
  type GameEvent,
  type GameSession,
  type GameState,
  type LegalActions,
  type PlayerId,
} from "@mc/engine";
import { sealForTable } from "../view/hidden-reverse.js";
import type { PaymentState } from "../view/payment-model.js";
import { judgePayment, type JudgedPayment } from "../view/payment-verdict.js";
import { actingPlayer } from "./acting-player.js";
import { nextTask } from "./preview-service.js";
import { emptyRecord, recordEvents, type GameRecord } from "./game-record.js";
import type { SaveMeta } from "./game-storage.js";
import { inVillainPhase, sealedEventStates } from "./session-core.js";
import type { DispatchResult, EngineHost, EngineUpdate, SavedGame, SessionConfig, UpdateListener } from "./host.js";
import type { PlayPayment, PlayPaymentQuestion } from "@mc/engine";
import { playPayment as readPlayPayment } from "@mc/engine";

export class DevStateHost implements EngineHost {
  readonly #initial: GameState;
  readonly #deps: EngineDeps;
  readonly #listeners = new Set<UpdateListener>();
  #session: GameSession | null = null;
  #version = 0;
  #config: SessionConfig | null = null;
  #record: GameRecord = emptyRecord();

  constructor(initial: GameState, deps: EngineDeps) {
    this.#initial = initial;
    this.#deps = deps;
  }

  /** Starts from the given state; the config only labels the update (a rematch is not offered for a dev state). */
  async start(config: SessionConfig): Promise<EngineUpdate> {
    this.#session = startSession(this.#initial);
    this.#version = 0;
    this.#record = recordEvents(emptyRecord(), [], this.#initial, this.#deps);
    this.#config = config;
    return this.#publish([]);
  }

  async resume(): Promise<EngineUpdate> {
    throw new Error("a dev state has nothing to resume");
  }

  async dispatch(command: Command): Promise<DispatchResult> {
    const session = this.#require();
    const result = sessionApply(session, command, this.#deps, { recordStates: inVillainPhase });
    if (!result.ok) return { ok: false, error: result.error };
    this.#session = result.session;
    this.#version += 1;
    this.#record = recordEvents(this.#record, result.events, result.session.state, this.#deps);
    return { ok: true, update: this.#publish(result.events, result.states ?? []) };
  }

  async rewindTo(): Promise<EngineUpdate> {
    throw new Error("a dev state cannot be rewound");
  }

  async legalActions(playerId: PlayerId): Promise<LegalActions> {
    return queryLegalActions(this.#require().state, playerId, this.#deps);
  }

  async judgePayment(playerId: PlayerId, payment: PaymentState): Promise<JudgedPayment> {
    return this.judgePaymentNow(playerId, payment);
  }

  judgePaymentNow(playerId: PlayerId, payment: PaymentState): JudgedPayment {
    return { version: this.#version, verdict: judgePayment(this.#require().state, playerId, payment, this.#deps) };
  }

  async preview(command: Command, version: number, answers?: PreviewAnswers): Promise<OutcomePreview | null> {
    await nextTask();
    if (version !== this.#version) return null;
    const { state } = this.#require();
    return previewCommand(sealForTable(state), command, this.#deps, answers);
  }

  async playPayment(question: PlayPaymentQuestion, version: number): Promise<PlayPayment | null> {
    await nextTask();
    if (version !== this.#version) return null;
    return readPlayPayment(sealForTable(this.#require().state), this.#deps, question);
  }

  subscribe(listener: UpdateListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  async save(): Promise<SavedGame> {
    const { log } = this.#require();
    return { initialState: log.initialState, commands: log.commands };
  }

  async latestSave(): Promise<SaveMeta | null> {
    return null;
  }

  async activeSaves(): Promise<readonly SaveMeta[]> {
    return [];
  }

  async retireSave(_gameId: string): Promise<void> {}

  async deleteSaves(_gameIds: readonly string[]): Promise<number> {
    return 0;
  }

  async listSaves(): Promise<readonly SaveMeta[]> {
    return [];
  }

  async backfillSummaries(): Promise<number> {
    return 0;
  }

  dispose(): void {
    this.#listeners.clear();
  }

  #publish(events: readonly GameEvent[], states: readonly EventState[] = []): EngineUpdate {
    const { state } = this.#require();
    const toAct = actingPlayer(state);
    const update: EngineUpdate = {
      version: this.#version,
      // Sealed as the engine session's snapshot is (`sealForTable`); the legal actions are read from the full state.
      state: sealForTable(state),
      events,
      legal: toAct ? { playerId: toAct, actions: queryLegalActions(state, toAct, this.#deps) } : null,
      record: this.#record,
      saveError: null,
      // Every update carries it, as a real host's does: the board reads which scenario it is playing.
      config: this.#config,
      // The table at the villain phase's events, as a real host sends it: without it the table shows the phase's end at once.
      ...(states.length > 0
        ? {
            states: sealedEventStates(states).map(({ at, state: then }) => ({
              at,
              state: { ...then, cardPool: state.cardPool },
            })),
          }
        : {}),
    };
    for (const listener of [...this.#listeners]) listener(update);
    return update;
  }

  #require(): GameSession {
    if (!this.#session) throw new Error("the dev state has not been started");
    return this.#session;
  }
}
