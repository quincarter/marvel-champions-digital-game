/**
 * The decisions a table answers without a sheet, for every screen that hosts a game's decisions (the Board, and the
 * setup screen before it, issue #1677): the one gate both go through, so an exception made for one holds for the other.
 */
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { attackTargetNoteOf } from "./choice-tile-notes.js";
import {
  SoleTargetAnswerer,
  soleMandatoryTargetOf,
  soleTargetAnswerHeld,
  type SoleTargetOutcome,
  type SoleTargetSituation,
  type SoleTargetStore,
} from "./sole-target-answer.js";

/** The store's state the gate reads (`SessionState`'s fields of the same names). */
export interface TableAnswerState {
  readonly game: GameState | null;
  readonly gameId: string | null;
  readonly version: number;
}

/** An option's id, or "the player must be asked", though one option is all there is; null where nothing is known. */
export type KnownAnswer = string | { readonly ask: true } | null;

export interface TableAnswerSituation extends Omit<SoleTargetSituation, "busy" | "remembered" | "knownAnswer"> {
  /** A guided run is on, with no step showing: only an answer already known is given, none is picked for the player. */
  readonly guidedRun?: boolean;
}

export class TableAnswerer extends SoleTargetAnswerer {
  /** Whether the open choice leaves out an enemy it can name a cause for, worked out once per choice and version. */
  #leftOut: { readonly key: string; readonly explains: boolean } | null = null;

  /**
   * `known`: the answer already known for a choice, if any: the target an upgrade or support was dropped on
   * (`BoardController.droppedAnswer`), or the room's (`talkedAnswer` in `platform/room.ts`), The Merc with the Mouth's
   * "yes" for a seat that talked in the chat this player phase (Q50). `local` is any seat this device plays,
   * never another device's (#1320, A).
   */
  constructor(
    onRefused: () => void,
    private readonly known: (choice: PendingChoice, local: boolean) => KnownAnswer,
  ) {
    super(onRefused);
  }

  /** Answers the pending choice when there is nothing to decide; "manual" means the sheet asks. */
  answer(
    state: TableAnswerState,
    situation: TableAnswerSituation,
    deps: EngineDeps,
    store: SoleTargetStore,
  ): SoleTargetOutcome {
    const choice = state.game?.pendingChoice;
    if (!state.game || !choice || soleTargetAnswerHeld(state.gameId)) return "manual";
    const { local } = situation;
    // An attack whose other enemies can't be attacked (Face the Past, guard) is asked on the sheet, which says why, so
    // the player sees the villain was left out rather than the game picking a minion for them (issue #1236).
    // Not one the player has just aimed themselves: they were told as they aimed it.
    const knownAnswer = this.known(choice, local);
    if (typeof knownAnswer === "object" && knownAnswer !== null) return "manual";
    if (situation.guidedRun && knownAnswer === null) return "manual";
    if (
      knownAnswer === null &&
      soleMandatoryTargetOf(choice, local) !== null &&
      this.#explainsLeftOut(state.game, choice, state.version, deps)
    )
      return "manual";
    return this.sync(choice, state.version, { ...situation, knownAnswer }, store);
  }

  #explainsLeftOut(game: GameState, choice: PendingChoice, version: number, deps: EngineDeps): boolean {
    const key = `${choice.choiceId}@${version}`;
    if (this.#leftOut?.key !== key) this.#leftOut = { key, explains: attackTargetNoteOf(game, choice, deps) !== null };
    return this.#leftOut.explains;
  }

  override clear(): void {
    super.clear();
    this.#leftOut = null;
  }
}
