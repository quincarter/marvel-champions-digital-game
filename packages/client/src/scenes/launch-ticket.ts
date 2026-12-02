/**
 * A cancellable identity for one overlay launch, carried from the call to the moment the overlay really starts.
 *
 * A `scene.launch(K)` does not start K when it is made: the scene loader may hold it behind K's chunk
 * (`scene-loader.ts`), and Phaser then queues the start for its next step (`router/scene-bridge.ts` tags that queue entry).
 * Whoever made the launch can take it back on the way with its ticket: the loader drops a deferred call whose ticket was
 * cancelled, and the queued start checks the ticket before it starts the scene. A ticket belongs to one launch, so
 * cancelling it never touches a newer launch of the same key.
 *
 * The ticket rides along ambiently: a launch made inside `withLaunchTicket(ticket, ...)` carries it, so the ~300 call
 * sites that launch a scene do not change.
 */
export class LaunchTicket {
  #cancelled = false;
  #used = false;
  #onUse: (() => void)[] = [];
  #onCancel = new Set<() => void>();

  /** Taken back: the launch must not start its overlay. */
  get cancelled(): boolean {
    return this.#cancelled;
  }

  /** Over either way: its start ran, or it was taken back. */
  get settled(): boolean {
    return this.#cancelled || this.#used;
  }

  /** Takes the launch back, if its overlay has not started yet. */
  cancel(): void {
    if (this.#used || this.#cancelled) return;
    this.#cancelled = true;
    const listeners = [...this.#onCancel];
    this.#onCancel.clear();
    for (const fn of listeners) fn();
  }

  /** Calls `fn` once the launch is taken back (at once if it already was); the returned function stops listening. */
  onCancel(fn: () => void): () => void {
    if (this.#cancelled) {
      fn();
      return () => undefined;
    }
    this.#onCancel.add(fn);
    return () => void this.#onCancel.delete(fn);
  }

  /** Runs `fn` when the start is about to run and was not taken back (never for a launch cancelled first). */
  onUse(fn: () => void): void {
    if (this.#used) fn();
    else if (!this.#cancelled) this.#onUse.push(fn);
  }

  /** The start is running now: true when it may go ahead, false when the launch was taken back. */
  use(): boolean {
    if (this.#cancelled) return false;
    this.#used = true;
    for (const fn of this.#onUse.splice(0)) fn();
    return true;
  }
}

let ambient: LaunchTicket | undefined;

/** The ticket of the launch being made right now, if it has one. */
export function currentLaunchTicket(): LaunchTicket | undefined {
  return ambient;
}

/** Runs `run` with `ticket` as the ambient ticket, so a launch it makes (and the start Phaser queues for it) carries it. */
export function withLaunchTicket<T>(ticket: LaunchTicket | undefined, run: () => T): T {
  const outer = ambient;
  ambient = ticket;
  try {
    return run();
  } finally {
    ambient = outer;
  }
}
