/**
 * The order `SessionStore` opens games in (a start, a resume, a seat's or a replay's open). The host swaps its one session
 * when its call completes, and a call that has begun cannot be cancelled, so two overlapping opens would let the slower,
 * older one replace the newer game when it lands: opens run **one at a time, in the order asked**.
 *
 * An open has two parts. Its `prepare` (a resume's device sync) is cancellable: it never touches the host. Its `enter` is the
 * host call itself. An open holds the queue through its `prepare` only while it is still wanted (#1106 review): it gives up,
 * and releases the queue at once, the moment its `signal` aborts or it is superseded, without waiting for `prepare` to
 * finish. A `prepare` that answers later is ignored (its result and any rejection), so it never installs anything. Only an
 * open that has begun `enter` holds the queue until the host answers.
 *
 * An open is superseded by any newer open asked while it is not yet at the host and still wanted (a start, a seat's open,
 * another resume), and by `supersedeAll` (the session going to another store). Supersession is final: an open that gave
 * up stays given up, even if the newer open is aborted afterwards.
 */
export class OpenQueue {
  /** The open in flight or queued last, so the next waits for it; null when none. */
  #tail: Promise<void> | null = null;
  /** The opens asked and not yet run to their end, oldest first. */
  readonly #asked: { readonly id: number; readonly signal: AbortSignal | undefined }[] = [];
  #nextId = 0;
  /** Opens numbered up to this gave up when the session went to another store. */
  #supersededTo = 0;
  /** Re-checks of the opens still preparing, run whenever one of them may have been superseded. */
  readonly #wakers = new Set<() => void>();

  /**
   * Whether an open asked after the `n`th, and still wanted (not aborted), has not yet run to its end: the same test an
   * open uses to tell it was superseded (aborted newer opens supersede nothing).
   */
  liveAfter(n: number): boolean {
    return this.#asked.some((other) => other.id > n && !other.signal?.aborted);
  }

  /** Every open asked so far and not yet at the host gives up. */
  supersedeAll(): void {
    this.#supersededTo = this.#nextId;
    this.#wake();
  }

  /**
   * Queues one open. Resolves true when it reached the host (`enter` ran, whatever the host answered), false when it gave
   * up first: aborted, superseded, or its turn came after either. A `prepare` that rejects while the open is still wanted
   * rejects this.
   */
  run(prepare: () => Promise<void>, enter: () => Promise<void>, signal?: AbortSignal): Promise<boolean> {
    const me = { id: ++this.#nextId, signal };
    this.#asked.push(me);
    // An older open still preparing is superseded by this one without waiting for its prepare to end. Checked a microtask
    // later, so an open its caller aborts in the same step it was asked (a visit ending as it asks) supersedes nothing.
    queueMicrotask(() => this.#wake());
    const current = (): boolean =>
      !signal?.aborted &&
      me.id > this.#supersededTo &&
      !this.#asked.some((other) => other.id > me.id && !other.signal?.aborted);
    const turn = async (): Promise<boolean> => {
      try {
        if (!current()) return false;
        if (!(await this.#prepared(prepare, current, signal))) return false;
        if (!current()) return false;
        await enter();
        return true;
      } finally {
        this.#asked.splice(this.#asked.indexOf(me), 1);
      }
    };
    const started = this.#tail === null ? turn() : this.#tail.then(turn);
    const settled = started.then(
      () => undefined,
      () => undefined,
    );
    this.#tail = settled;
    void settled.then(() => {
      if (this.#tail === settled) this.#tail = null;
    });
    return started;
  }

  /** Runs `prepare`, raced against the open giving up: true once it finished while still wanted, false on giving up. */
  #prepared(prepare: () => Promise<void>, current: () => boolean, signal: AbortSignal | undefined): Promise<boolean> {
    return new Promise<boolean>((resolve, reject) => {
      let open = true;
      const finish = (): void => {
        open = false;
        this.#wakers.delete(check);
        signal?.removeEventListener("abort", check);
      };
      const check = (): void => {
        if (!open || current()) return;
        finish();
        resolve(false);
      };
      this.#wakers.add(check);
      signal?.addEventListener("abort", check);
      // A prepare that answers after the open gave up changes nothing, and its rejection is not unhandled.
      // A prepare that throws before returning a promise takes the same road as one that rejects, so the check is released.
      // Called directly (not from a further promise), so a prepare that answers at once keeps its timing.
      let prepared: Promise<void>;
      try {
        prepared = prepare();
      } catch (cause) {
        prepared = Promise.reject(cause);
      }
      prepared.then(
        () => {
          if (!open) return;
          finish();
          resolve(true);
        },
        (cause: unknown) => {
          if (!open) return;
          finish();
          reject(cause);
        },
      );
    });
  }

  #wake(): void {
    for (const check of [...this.#wakers]) check();
  }
}
