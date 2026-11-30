/**
 * Whether Deck edit is writing the run, as one gate per scene that belongs to a visit: Back and Try again do nothing while it is held. A
 * scene object is reused across visits, so the gate is reset when a visit opens (`reset`), and every hold has its own token: a write that
 * outlives its visit (a committed hand-over aborts the visit, so its `finally` never ran for the reopened screen) cannot release a hold that
 * belongs to a newer visit.
 */
export class WriteGate {
  #holder: symbol | null = null;

  get busy(): boolean {
    return this.#holder !== null;
  }

  /** Holds the gate; the returned token is the only thing that can release this hold. */
  hold(): symbol {
    const token = Symbol("deck-edit-write");
    this.#holder = token;
    return token;
  }

  /** Releases the hold `token` made, if it is still the current one. */
  release(token: symbol): void {
    if (this.#holder === token) this.#holder = null;
  }

  /** A new visit starts with nothing held, whatever an older visit's pending write does later. */
  reset(): void {
    this.#holder = null;
  }
}
