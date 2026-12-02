/**
 * A screen's state as a store: the plain state object the screen's flow and view models read and write, wrapped with one
 * revision signal, so the routed page draws again when anything it shows changed. The state keeps its shape; the store only
 * says "something changed" (`changed()`), and a page's render reads `revision` to be told.
 */
import { state } from "./signals.js";

export class RevisionStore<S> {
  readonly st: S;
  readonly #revision = state(0);

  constructor(st: S) {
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
