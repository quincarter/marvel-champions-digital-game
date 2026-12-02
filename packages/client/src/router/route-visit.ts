/**
 * One visit to a routed page: from when the page connects to when the route changes or the page goes. Everything a page
 * starts that outlives a call (a timer, a listener on `window`, a fetch it awaits) is tied to its visit, so leaving the
 * route stops all of it. Later layers use this instead of ad-hoc "is the page still here" flags.
 *
 * **The rule: after any await, re-check at the side-effect boundary.** A visit can end between a promise settling and
 * the code after it running (a Lit disconnect happens in a microtask too), so no promise wrapper can make "the next
 * line" safe. Touch the page only through `run`, `then`, or a `visit.alive` check in the same tick as the change.
 *
 *  - `then(promise, onValue, onError?)` is the owned continuation: it checks `alive` right before calling back, in the
 *    same tick, and drops an outcome that arrives after the end. Use it for "await the hand-off, then start".
 *  - `spawn(task)` runs an async task with the visit's signal; a `VisitEnded` / `AbortError` rejection is dropped, any
 *    other error is reported. Inside it `await visit.guard(...)` freely, then `visit.run(...)` each side effect.
 *  - `run(cb)` calls `cb` now, only while alive.
 *  - `guard(promise)` rejects with `VisitEnded` once the visit has ended (when the promise settles, or at once when the
 *    visit ends first), so a caller's `finally` runs and an `await` stops. It does NOT make the continuation safe on
 *    its own: a value handed on just before the end still reaches the next line, hence the rule above.
 *  - `signal` aborts (with the `VisitEnded` error as its reason) when the visit ends: pass it to `fetch` and to any
 *    worker request that takes one, so the work itself stops, not only the wait.
 *  - `setTimeout` / `setInterval` skip their callback once ended and return a `VisitTimer` to cancel early; `listen`
 *    and `add` return a remover. A fired or cancelled timer and a removed teardown leave nothing behind, so a visit that
 *    lives a long time does not grow.
 *  - `end()` is idempotent: timers are cleared, the signal aborts, then teardowns run, last registered first.
 */

/** The error a guarded promise rejects with once its visit has ended: a `DOMException` named "AbortError". */
export type VisitEnded = DOMException;

/** True for the visit's own end and for any other abort (a `fetch` given the visit's signal rejects so). */
export function isVisitEnded(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "AbortError";
}

/** A timer the visit owns; `cancel` clears it early (a no-op once it fired or the visit ended). */
export interface VisitTimer {
  cancel(): void;
}

function report(error: unknown): void {
  if (!isVisitEnded(error)) console.error(error);
}

export class RouteVisit {
  static #count = 0;

  /** Unique per visit, so a log line or a test can tell two visits to the same route apart. */
  readonly id: number = ++RouteVisit.#count;
  readonly #abort = new AbortController();
  /** Teardowns in registration order; each entry is its own closure, so the same function added twice is two entries. */
  readonly #disposers = new Set<() => void>();
  readonly #timers = new Set<VisitTimer>();

  get signal(): AbortSignal {
    return this.#abort.signal;
  }

  get alive(): boolean {
    return !this.#abort.signal.aborted;
  }

  /** How many timers and teardowns the visit holds right now: for leak checks in tests. */
  get held(): number {
    return this.#disposers.size + this.#timers.size;
  }

  setTimeout(fn: () => void, ms?: number): VisitTimer {
    return this.#schedule(true, fn, ms);
  }

  setInterval(fn: () => void, ms?: number): VisitTimer {
    return this.#schedule(false, fn, ms);
  }

  /** Adds a listener that is removed when the visit ends; the returned function removes it sooner. */
  listen(target: EventTarget, type: string, fn: (event: Event) => void, opts?: AddEventListenerOptions): () => void {
    if (!this.alive) return () => {};
    target.addEventListener(type, fn, opts);
    const off = (): void => target.removeEventListener(type, fn, opts);
    const remove = this.add(off);
    return () => {
      remove();
      off();
    };
  }

  /** Registers a teardown to run when the visit ends (at once, if it already has). The returned function unregisters it. */
  add(dispose: () => void): () => void {
    if (!this.alive) {
      dispose();
      return () => {};
    }
    const entry = (): void => dispose();
    this.#disposers.add(entry);
    return () => void this.#disposers.delete(entry);
  }

  /** Calls `cb` now when the visit is alive, and returns its result; otherwise does nothing and returns undefined. */
  run<R>(cb: () => R): R | undefined {
    return this.alive ? cb() : undefined;
  }

  /**
   * The owned continuation: calls `onValue` (or `onError`) when `promise` settles, only if the visit is still alive in
   * that same tick. An outcome after the end is dropped. With no `onError`, an error is reported unless it is an abort.
   */
  then<T>(promise: Promise<T>, onValue: (value: T) => void, onError?: (error: unknown) => void): void {
    promise.then(
      (value) => {
        if (this.alive) this.#call(() => onValue(value));
      },
      (error: unknown) => {
        if (this.alive) this.#call(() => (onError ? onError(error) : report(error)));
      },
    );
  }

  /**
   * Runs an async task with the visit's signal. A `VisitEnded` or other abort rejection is dropped; any other error is
   * reported. The returned promise settles when the task does and never rejects. Not started once the visit has ended.
   */
  spawn(task: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (!this.alive) return Promise.resolve();
    try {
      return task(this.signal).then(undefined, report);
    } catch (error) {
      report(error);
      return Promise.resolve();
    }
  }

  /** `promise`'s outcome while alive; rejects with `VisitEnded` once the visit ends. See the rule at the top of the file. */
  guard<T>(promise: Promise<T>): Promise<T> {
    const signal = this.signal;
    return new Promise<T>((resolve, reject) => {
      const ended = (): void => reject(signal.reason);
      signal.addEventListener("abort", ended, { once: true });
      const settle = (done: () => void): void => {
        signal.removeEventListener("abort", ended);
        if (signal.aborted) ended();
        else done();
      };
      promise.then(
        (value) => settle(() => resolve(value)),
        (error: unknown) => settle(() => reject(error)),
      );
      if (signal.aborted) ended();
    });
  }

  /** Ends the visit: clears the timers, aborts the signal, then runs the teardowns, last first. A second call does nothing. */
  end(): void {
    if (!this.alive) return;
    for (const timer of [...this.#timers]) timer.cancel();
    const disposers = [...this.#disposers].reverse();
    this.#disposers.clear();
    // Alive reads false from here on, so a teardown that registers another runs it at once.
    this.#abort.abort(new DOMException("The page's route visit ended.", "AbortError"));
    for (const dispose of disposers) this.#call(dispose);
  }

  #schedule(once: boolean, fn: () => void, ms: number | undefined): VisitTimer {
    if (!this.alive) return { cancel: () => {} };
    let handle: ReturnType<typeof setTimeout> | undefined;
    const timer: VisitTimer = {
      cancel: () => {
        if (!this.#timers.delete(timer)) return;
        if (once) clearTimeout(handle);
        else clearInterval(handle);
      },
    };
    const tick = (): void => {
      if (once) this.#timers.delete(timer);
      if (this.alive) this.#call(fn);
    };
    handle = once ? setTimeout(tick, ms) : setInterval(tick, ms);
    this.#timers.add(timer);
    return timer;
  }

  /** One failing callback or teardown must not leave the rest of the page's work running. */
  #call(fn: () => void): void {
    try {
      fn();
    } catch (error) {
      report(error);
    }
  }
}
