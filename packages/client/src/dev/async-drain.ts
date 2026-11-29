/**
 * The async work a page has in flight, for the e2e reset hook (`reset-for-test.ts`): one-shot timers, fetches and
 * IndexedDB transactions. Installed once on the page by `install-reset-for-test.ts` (test-hook builds only), it wraps
 * `setTimeout` / `clearTimeout`, `fetch` and `IDBDatabase.prototype.transaction` to keep a set of each.
 *
 * The reset takes a snapshot of that set when it starts and waits until every item in it has finished: the timers an
 * old screen armed have fired or been cleared, its fetches have settled and its transactions have completed. Work
 * started after the snapshot (the always-on edge scenes polling, the next screen) is not waited on, so the reset never
 * hangs on a timer that re-arms itself. A timer longer than `maxTimerMs` is not tracked: a screen that writes later than
 * that is not one a live page can hold, and a spec for it stays on a fresh page.
 */

/** The page objects the tracker wraps; a test passes fakes. */
export interface DrainTarget {
  setTimeout: (handler: TimerHandler, timeout?: number, ...args: unknown[]) => number;
  clearTimeout: (id: number | undefined) => void;
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

export interface DrainTracker {
  /** What is in flight now, as a snapshot `settled` can wait on. */
  snapshot(): DrainSnapshot;
  /** Resolves once everything in `snapshot` has finished, or rejects after `timeoutMs` naming what has not. */
  settled(snapshot: DrainSnapshot, timeoutMs: number): Promise<void>;
  /** Counts of what is in flight now (for a message). */
  pending(): { readonly timers: number; readonly fetches: number; readonly transactions: number };
}

export interface DrainSnapshot {
  readonly timers: ReadonlySet<number>;
  readonly fetches: ReadonlySet<Promise<unknown>>;
  readonly transactions: ReadonlySet<object>;
}

export function installDrainTracker(
  target: DrainTarget,
  idbDatabase: { prototype: { transaction: (...args: never[]) => IDBTransaction } } | null,
  maxTimerMs = 5000,
): DrainTracker {
  const timers = new Set<number>();
  const fetches = new Set<Promise<unknown>>();
  const transactions = new Set<object>();
  const waiters = new Set<() => void>();
  const changed = (): void => {
    for (const waiter of [...waiters]) waiter();
  };

  const originalSetTimeout = target.setTimeout.bind(target);
  const originalClearTimeout = target.clearTimeout.bind(target);
  target.setTimeout = (handler, timeout, ...args) => {
    if (typeof handler !== "function" || (timeout ?? 0) > maxTimerMs)
      return originalSetTimeout(handler, timeout, ...args);
    let id = 0;
    id = originalSetTimeout(() => {
      timers.delete(id);
      try {
        (handler as (...a: unknown[]) => void)(...args);
      } finally {
        changed();
      }
    }, timeout);
    timers.add(id);
    return id;
  };
  target.clearTimeout = (id) => {
    if (id !== undefined && timers.delete(id)) changed();
    originalClearTimeout(id);
  };

  if (target.fetch) {
    const originalFetch = target.fetch.bind(target);
    target.fetch = (input, init) => {
      const request = originalFetch(input, init);
      const tracked = request.then(
        () => undefined,
        () => undefined,
      );
      fetches.add(tracked);
      void tracked.then(() => {
        fetches.delete(tracked);
        changed();
      });
      return request;
    };
  }

  if (idbDatabase) {
    const original = idbDatabase.prototype.transaction;
    idbDatabase.prototype.transaction = function (this: IDBDatabase, ...args: never[]): IDBTransaction {
      const tx = original.apply(this, args);
      transactions.add(tx);
      const done = (): void => {
        transactions.delete(tx);
        changed();
      };
      // A request's error bubbles here without ending the transaction; only these two end it.
      tx.addEventListener("complete", done);
      tx.addEventListener("abort", done);
      return tx;
    } as typeof original;
  }

  const left = (snapshot: DrainSnapshot): string[] => [
    ...[...snapshot.timers].filter((id) => timers.has(id)).map((id) => `timer ${id}`),
    ...[...snapshot.fetches].filter((f) => fetches.has(f)).map(() => "a fetch"),
    ...[...snapshot.transactions].filter((t) => transactions.has(t)).map(() => "an IndexedDB transaction"),
  ];

  return {
    snapshot: () => ({ timers: new Set(timers), fetches: new Set(fetches), transactions: new Set(transactions) }),
    pending: () => ({ timers: timers.size, fetches: fetches.size, transactions: transactions.size }),
    settled: (snapshot, timeoutMs) =>
      new Promise<void>((resolve, reject) => {
        const check = (): void => {
          if (left(snapshot).length > 0) return;
          waiters.delete(check);
          originalClearTimeout(timer);
          resolve();
        };
        const timer = originalSetTimeout(() => {
          waiters.delete(check);
          const still = left(snapshot);
          if (still.length === 0) resolve();
          else reject(new Error(`still in flight after ${timeoutMs} ms: ${still.join(", ")}`));
        }, timeoutMs);
        waiters.add(check);
        check();
      }),
  };
}
