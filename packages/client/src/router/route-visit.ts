/**
 * One visit to a routed page: from when the page connects to when the route changes or the page goes. Everything a page
 * starts that outlives a call (a timer, a listener on `window`, a fetch it awaits) is tied to its visit, so leaving the
 * route stops all of it and no continuation touches a page that is gone. Later layers use this instead of ad-hoc
 * "is the page still here" flags.
 *
 *  - `signal` aborts when the visit ends, for `fetch(url, { signal })` and anything else that takes one.
 *  - `setTimeout` / `setInterval` skip their callback once ended, and their handles are cleared on end.
 *  - `listen` removes the listener on end; `add` registers any other teardown.
 *  - `guard(promise)` settles only while alive. After the visit ends it never settles, so the code after an `await`
 *    never runs against a page that has gone. Wrap each await that touches the page in `visit.guard(...)`.
 *  - `end()` is idempotent: disposers run in reverse order of registration, then the signal aborts.
 */
export class RouteVisit {
  static #count = 0;

  /** Unique per visit, so a log line or a test can tell two visits to the same route apart. */
  readonly id: number = ++RouteVisit.#count;
  readonly #abort = new AbortController();
  readonly #disposers: (() => void)[] = [];

  get signal(): AbortSignal {
    return this.#abort.signal;
  }

  get alive(): boolean {
    return !this.#abort.signal.aborted;
  }

  setTimeout(fn: () => void, ms?: number): ReturnType<typeof setTimeout> {
    const handle = setTimeout(() => {
      if (this.alive) fn();
    }, ms);
    this.add(() => clearTimeout(handle));
    return handle;
  }

  setInterval(fn: () => void, ms?: number): ReturnType<typeof setInterval> {
    const handle = setInterval(() => {
      if (this.alive) fn();
    }, ms);
    this.add(() => clearInterval(handle));
    return handle;
  }

  /** Adds a listener that is removed when the visit ends. */
  listen(target: EventTarget, type: string, fn: (event: Event) => void, opts?: AddEventListenerOptions): void {
    target.addEventListener(type, fn, opts);
    this.add(() => target.removeEventListener(type, fn, opts));
  }

  /** Registers a teardown to run when the visit ends (at once, if it already has). */
  add(dispose: () => void): void {
    if (this.alive) this.#disposers.push(dispose);
    else dispose();
  }

  /** The promise's outcome while the visit is alive; after the end it never settles, so no continuation runs. */
  guard<T>(promise: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      promise.then(
        (value) => {
          if (this.alive) resolve(value);
        },
        (error: unknown) => {
          if (this.alive) reject(error);
        },
      );
    });
  }

  /** Ends the visit: runs the teardowns, last registered first, then aborts the signal. A second call does nothing. */
  end(): void {
    if (!this.alive) return;
    const disposers = this.#disposers.splice(0).reverse();
    // Alive reads false from here on, so a teardown that registers another runs it at once.
    this.#abort.abort();
    for (const dispose of disposers) {
      try {
        dispose();
      } catch {
        // One failing teardown must not leave the rest of the page's work running.
      }
    }
  }
}
