/**
 * The Decks & Collection screen's state as a store: `DecksState` (the player's choices on the screen and what its workers
 * last answered, plain fields the engine view models read) wrapped with one revision signal, so the routed page re-renders
 * when anything the screen shows changed. The state class and the worker clients keep their shape (request generations,
 * snapshots and the pool worker's pending rules live in `PoolClient`, untouched); the store only says "something changed".
 */
import { DecksState } from "../../scenes/decks/decks-state.js";
import { state } from "./signals.js";

export class DecksStore {
  readonly st: DecksState;
  readonly #revision = state(0);

  constructor(st: DecksState = new DecksState()) {
    this.st = st;
  }

  /** Read inside a page's render: tracked, so the page draws again after `changed()`. */
  get revision(): number {
    return this.#revision.get();
  }

  /** The screen state changed (a press, a filter, a worker's answer): the page draws again. */
  changed(): void {
    this.#revision.set(this.#revision.get() + 1);
  }
}
