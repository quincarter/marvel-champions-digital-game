/**
 * The deck builder's state as a store: `BuilderState` (the player's choices on the screen, the deck being edited, the rules'
 * and campaign's refusals and what the pool worker last answered) wrapped with one revision signal, so the routed page draws
 * again when anything it shows changed. `BuilderState` and the worker clients keep their shape (request generations, input
 * snapshots, pending rules and the verdict grace live in `BuilderState` and `PoolClient`, untouched, as do the synchronous
 * Add / Remove refusal checks); the store only says "something changed".
 */
import { BuilderState } from "../../scenes/deck-builder/builder-state.js";
import { state } from "./signals.js";

export class DeckBuilderStore {
  readonly st: BuilderState;
  readonly #revision = state(0);

  constructor(st: BuilderState = new BuilderState()) {
    this.st = st;
  }

  /** Read inside a page's render: tracked, so the page draws again after `changed()`. */
  get revision(): number {
    return this.#revision.get();
  }

  /** The builder's state changed (a press, a filter, a worker's answer): the page draws again. */
  changed(): void {
    this.#revision.set(this.#revision.get() + 1);
  }
}
