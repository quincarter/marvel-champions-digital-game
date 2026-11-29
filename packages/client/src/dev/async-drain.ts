/**
 * The async work a live page has in flight, for the e2e reset hook (`reset-for-test.ts`): one-shot timers, fetches
 * (to the end of reading their bodies) and IndexedDB transactions. Installed only on a live page by
 * `install-reset-for-test.ts`, it wraps `setTimeout` / `clearTimeout` / `clearInterval`, `fetch`, the `Response` body
 * readers and `IDBDatabase.prototype.transaction`, and keeps each piece of work in flight.
 *
 * **What a reset waits for.** When the reset starts, everything in flight is marked *old*: the work the screens being
 * stopped (and anything else then running) had going. Work is old too when it is started by old work: from inside an
 * old timer's callback, from a continuation of an old fetch or of reading its body, or from an old transaction's
 * completion, up to the end of the task that ran it and its microtasks. So a timer that schedules a timer, a fetch
 * whose `.json()` then writes, or a transaction that opens another, are all followed to the end. `drained` resolves
 * once no old work is left, or rejects after its time limit naming what is.
 *
 * **What it does not change.** The wrappers are transparent: a timer's callback gets the same `this` and arguments, its
 * id is the native id (so `clearTimeout`, and `clearInterval` on a timeout id, work as they do natively), a string
 * handler and `setInterval` are not touched, and a fetch and its response are the native ones. A timer longer than
 * `maxTimerMs` is not followed: a screen that writes later than that is not one a live page can hold.
 */

/** The page objects the tracker wraps; a test passes fakes. */
export interface DrainTarget {
  setTimeout: (handler: TimerHandler, timeout?: number, ...args: unknown[]) => number;
  clearTimeout: (id: number | undefined) => void;
  clearInterval?: (id: number | undefined) => void;
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

export interface DrainHosts {
  /** `IDBDatabase`, or null where there is none. */
  readonly idbDatabase?: { prototype: { transaction: (...args: never[]) => IDBTransaction } } | null;
  /** `Response`, whose body readers are followed for an old fetch. */
  readonly response?: { prototype: Response } | null;
}

export interface DrainTracker {
  /** Marks everything in flight now as old: the work `drained` waits out. */
  markOld(): void;
  /**
   * Runs `run` (the screens being stopped and shutting down) with everything it starts, and everything any code starts
   * until it settles, marked old.
   */
  whileOld<T>(run: () => Promise<T>): Promise<T>;
  /** Resolves once no old work is in flight, or rejects after `timeoutMs` naming what still is. */
  drained(timeoutMs: number): Promise<void>;
  /** What is in flight now, and how much of it is old (for a message, and for tests). */
  pending(): { readonly timers: number; readonly fetches: number; readonly transactions: number; readonly old: number };
}

const BODY_READERS = ["json", "text", "arrayBuffer", "blob", "formData", "bytes"] as const;

export function installDrainTracker(target: DrainTarget, hosts: DrainHosts = {}, maxTimerMs = 5000): DrainTracker {
  type Work = { readonly kind: "timer" | "fetch" | "body" | "transaction"; readonly label: string };
  const inFlight = new Set<Work>();
  const old = new Set<Work>();
  const timers = new Map<number, Work>();
  const oldResponses = new WeakSet<object>();
  const waiters = new Set<() => void>();
  /** Above zero while old work's own task (and its microtasks) runs: whatever starts then is old too. */
  let inheriting = 0;

  const nativeSetTimeout = target.setTimeout.bind(target);
  const nativeClearTimeout = target.clearTimeout.bind(target);
  const nativeClearInterval = target.clearInterval?.bind(target);

  const changed = (): void => {
    for (const waiter of [...waiters]) waiter();
  };
  const start = (kind: Work["kind"], label: string): Work => {
    const work = { kind, label };
    inFlight.add(work);
    if (inheriting > 0) old.add(work);
    return work;
  };
  const finish = (work: Work): void => {
    inFlight.delete(work);
    old.delete(work);
    changed();
  };
  /**
   * Runs `run` as old work's continuation when `wasOld`: what it starts, synchronously or in the microtasks that follow
   * it, is old too, until a native zero timeout ends the task.
   */
  const asOld = <T>(wasOld: boolean, run: () => T): T => {
    if (!wasOld) return run();
    inheriting++;
    nativeSetTimeout(() => {
      inheriting--;
      changed();
    }, 0);
    return run();
  };
  /** Ends `work`, its continuation `run` opened first as old work when it was old, so a drain never sees a gap. */
  const handOff = <T>(work: Work, wasOld: boolean, run: () => T): T => {
    const result = asOld(wasOld, run);
    finish(work);
    return result;
  };

  target.setTimeout = function (this: unknown, handler: TimerHandler, timeout?: number, ...args: unknown[]): number {
    const delay = Number(timeout ?? 0);
    if (typeof handler !== "function" || !(delay <= maxTimerMs)) {
      return nativeSetTimeout(handler, timeout, ...args);
    }
    const work = start("timer", `a ${Math.round(delay || 0)} ms timer`);
    let id = 0;
    // A plain function, so the native timer's own receiver and arguments reach the callback unchanged.
    id = nativeSetTimeout(
      function (this: unknown, ...given: unknown[]) {
        const wasOld = old.has(work);
        timers.delete(id);
        try {
          return asOld(wasOld, () => Reflect.apply(handler as (...a: unknown[]) => unknown, this, given));
        } finally {
          finish(work);
        }
      },
      timeout,
      ...args,
    );
    timers.set(id, work);
    return id;
  } as DrainTarget["setTimeout"];
  const forget = (id: number | undefined): void => {
    if (id === undefined) return;
    const work = timers.get(id);
    if (!work) return;
    timers.delete(id);
    finish(work);
  };
  target.clearTimeout = (id) => {
    nativeClearTimeout(id);
    forget(id);
  };
  if (nativeClearInterval) {
    // Timeouts and intervals share their ids: clearing a timeout's id with clearInterval cancels it natively.
    target.clearInterval = (id) => {
      nativeClearInterval(id);
      forget(id);
    };
  }

  if (target.fetch) {
    const nativeFetch = target.fetch.bind(target);
    target.fetch = (input, init) => {
      const work = start("fetch", `a fetch of ${String(input instanceof Request ? input.url : input)}`);
      const wasOld = (): boolean => old.has(work);
      return nativeFetch(input, init).then(
        (response) => {
          const isOld = wasOld();
          if (isOld) oldResponses.add(response);
          // The caller's continuation runs as this one's: its body read and what follows it are old work too.
          return handOff(work, isOld, () => response);
        },
        (error: unknown) => handOff(work, wasOld(), () => Promise.reject(error)),
      );
    };
  }

  const responseProto = hosts.response?.prototype as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
  if (responseProto) {
    for (const name of BODY_READERS) {
      const native = responseProto[name];
      if (typeof native !== "function") continue;
      responseProto[name] = function (this: object, ...args: unknown[]) {
        const read = Reflect.apply(native, this, args) as Promise<unknown>;
        // Every body read is work in flight, as a fetch is: a read that started before a reset is marked old by it,
        // and a read of an old response (or one old work starts) is old from the start. Whether it is old is decided
        // when it ends, so the code awaiting it runs as old work too.
        const work = start("body", `reading a response body (${name})`);
        if (oldResponses.has(this)) old.add(work);
        return read.then(
          (value) => handOff(work, old.has(work), () => value),
          (error: unknown) => handOff(work, old.has(work), () => Promise.reject(error)),
        );
      };
    }
  }

  const idb = hosts.idbDatabase;
  if (idb) {
    const native = idb.prototype.transaction;
    idb.prototype.transaction = function (this: IDBDatabase, ...args: never[]): IDBTransaction {
      const tx = native.apply(this, args);
      const work = start("transaction", "an IndexedDB transaction");
      const done = (): void => {
        // Its own completion handlers run in this task: what they start is old too.
        handOff(work, old.has(work), () => undefined);
      };
      // A request's error bubbles here without ending the transaction; only these two end it.
      tx.addEventListener("complete", done);
      tx.addEventListener("abort", done);
      return tx;
    } as typeof native;
  }

  return {
    markOld: () => {
      for (const work of inFlight) old.add(work);
    },
    whileOld: async (run) => {
      inheriting++;
      try {
        return await run();
      } finally {
        // Held to the end of this task's microtasks, like any old task.
        nativeSetTimeout(() => {
          inheriting--;
          changed();
        }, 0);
      }
    },
    pending: () => ({
      timers: [...inFlight].filter((w) => w.kind === "timer").length,
      fetches: [...inFlight].filter((w) => w.kind === "fetch" || w.kind === "body").length,
      transactions: [...inFlight].filter((w) => w.kind === "transaction").length,
      old: old.size,
    }),
    drained: (timeoutMs) =>
      new Promise<void>((resolve, reject) => {
        // Quiet means no old work in flight and no old task still running (whose microtasks may start more).
        const quiet = (): boolean => old.size === 0 && inheriting === 0;
        const check = (): void => {
          if (!quiet()) return;
          waiters.delete(check);
          nativeClearTimeout(limit);
          resolve();
        };
        const limit = nativeSetTimeout(() => {
          waiters.delete(check);
          if (quiet()) return resolve();
          const left = [...old].map((work) => work.label);
          reject(new Error(`still running after ${timeoutMs} ms: ${left.join(", ") || "an old task's microtasks"}`));
        }, timeoutMs);
        waiters.add(check);
        check();
      }),
  };
}

/** What `stopAndDrain` works through: the running game's screens, or fakes in a test. */
export interface StopAndDrainSteps {
  /** Stops every screen still running, resolving with their keys once they have shut down. */
  stopAll(): Promise<readonly string[]>;
  /** Lets the frames after a stop run (the screens' last draws and their shutdown work). */
  settle(): Promise<void>;
  /** Whether any screen is running now. */
  anyRunning(): boolean;
}

/**
 * Stops the screens and drains their work until the page is quiet. Everything in flight is marked old, then each pass
 * stops whatever screen is running, under `whileOld` so what that starts is old, and is always followed by a full
 * drain. The page is quiet once a pass found no screen to stop, its drain found no old work left (nothing started in
 * that pass, or by what that pass's work started, is still running) and no screen is running after it. A page that
 * still opens screens after `maxRounds` passes, or whose old work outlasts `timeoutMs`, is not quiet: it rejects.
 */
export async function stopAndDrain(
  tracker: DrainTracker,
  steps: StopAndDrainSteps,
  timeoutMs: number,
  maxRounds = 5,
): Promise<void> {
  tracker.markOld();
  for (let round = 1; ; round++) {
    const stopped = await tracker.whileOld(async () => {
      const keys = await steps.stopAll();
      await steps.settle();
      return keys;
    });
    await tracker.drained(timeoutMs).catch((error: Error) => {
      throw new Error(`the stopped screens' work did not finish: ${error.message}`);
    });
    if (stopped.length === 0 && !steps.anyRunning()) return;
    if (round >= maxRounds) throw new Error(`screens keep opening: ${stopped.join(", ")}`);
  }
}
