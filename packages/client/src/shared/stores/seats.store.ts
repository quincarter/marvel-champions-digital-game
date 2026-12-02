/**
 * Take your seats' state as a store: `SeatsState` (the draft and the choices the player made on the screen, which the presses
 * in `scenes/seats/seats-actions.ts` write) with the revision signal of `RevisionStore`, and a second, light one: the hover or
 * the focus moved, so only the detail panel, the paging glyphs and the key hints are read again, and nothing is composed.
 */
import { SeatsState } from "../../scenes/seats/seats-state.js";
import { RevisionStore } from "./revision-store.js";
import { state } from "./signals.js";

export class SeatsStore extends RevisionStore<SeatsState> {
  readonly #light = state(0);

  constructor(st: SeatsState = new SeatsState()) {
    super(st);
  }

  /** Read inside a page's render: tracked, so the page draws again after `lightChanged()`. */
  get lightRevision(): number {
    return this.#light.get();
  }

  /** The hover or the focus moved: the parts of the page that follow them draw again. */
  lightChanged(): void {
    this.#light.set(this.#light.get() + 1);
  }
}
