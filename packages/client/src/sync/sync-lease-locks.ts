/**
 * The cross-tab mutex used where `navigator.locks` is missing (Codex P1, PR #1403): a lease in `localStorage`, the one
 * store every instance of this origin shares and the sync code already needs. Same contract as the Web Lock it stands
 * in for (`LinkLocks`): one holder at a time, held until the callback settles, `ifAvailable` never waits, `signal`
 * gives up a wait, and a request that cannot be made (storage refuses) rejects without running the callback, so a
 * destructive change fails closed (`SyncLockRefused`) instead of running unlocked.
 *
 * The lease is `{owner, expires}` under `LEASE_KEY`. Acquiring is write-then-read-back: read it (live and not ours:
 * refused), write ours, wait a short settle delay so a racing instance's write lands, read again and hold the lease
 * only if it is still ours. The holder renews it while it works, so a long replace keeps it; an instance closed or
 * killed stops renewing and the lease expires `ttlMs` later, which frees it for the next change in any instance.
 * Waiters poll, and wake at once on a `BroadcastChannel` message where the browser has one.
 *
 * `localStorage` has no compare-and-swap, so this narrows the race rather than closing it the way Web Locks do: two
 * instances must write within one settle delay of each other and the later write must be read back by neither first.
 * Every browser and webview the app ships in has Web Locks; this is the safety net for one that does not.
 */
import type { LinkLocks } from "./sync-service.js";

export const LEASE_KEY = "mc-sync-link-lease";

export interface LeaseStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LeaseOptions {
  readonly now?: () => number;
  /** Waits `ms`; real timers by default. */
  readonly sleep?: (ms: number) => Promise<void>;
  /** The wait between writing the lease and reading it back (default 30 ms; 0 reads back at once). */
  readonly settleMs?: number;
  /** How long a lease lives without renewal (default 15 s). */
  readonly ttlMs?: number;
  /** How often a waiter looks again (default 250 ms). */
  readonly pollMs?: number;
  /** A wake-up channel shared by the instances; the `BroadcastChannel` of this origin by default, when there is one. */
  readonly channel?: LeaseChannel | null;
}

/** The slice of `BroadcastChannel` the lease uses. */
export interface LeaseChannel {
  postMessage(message: unknown): void;
  onmessage: ((event: unknown) => void) | null;
  close(): void;
}

interface Lease {
  readonly owner: string;
  readonly expires: number;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function openChannel(): LeaseChannel | null {
  try {
    if (typeof BroadcastChannel !== "function") return null;
    const channel = new BroadcastChannel(LEASE_KEY);
    return {
      postMessage: (message) => channel.postMessage(message),
      set onmessage(handler: ((event: unknown) => void) | null) {
        channel.onmessage = handler;
      },
      get onmessage() {
        return channel.onmessage as ((event: unknown) => void) | null;
      },
      close: () => channel.close(),
    };
  } catch {
    return null;
  }
}

export class LeaseLocks implements LinkLocks {
  readonly #storage: LeaseStorage;
  readonly #now: () => number;
  readonly #sleep: (ms: number) => Promise<void>;
  readonly #settleMs: number;
  readonly #ttlMs: number;
  readonly #pollMs: number;
  readonly #channel: LeaseOptions["channel"];
  readonly #owner = `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  /**
   * True from the moment this instance starts acquiring until it has released: claimed synchronously, before any await,
   * so its own requests queue behind it and `#tryAcquire` only ever competes with other instances.
   */
  #busy = false;
  #holding = false;
  readonly #onHide = () => this.release();
  readonly #wake = new Set<() => void>();

  constructor(storage: LeaseStorage, options: LeaseOptions = {}) {
    this.#storage = storage;
    this.#now = options.now ?? Date.now;
    this.#sleep = options.sleep ?? realSleep;
    this.#settleMs = options.settleMs ?? 30;
    this.#ttlMs = options.ttlMs ?? 15_000;
    this.#pollMs = options.pollMs ?? 250;
    this.#channel = options.channel === undefined ? openChannel() : options.channel;
    if (this.#channel) this.#channel.onmessage = () => this.#wakeAll();
    globalThis.addEventListener?.("pagehide", this.#onHide);
  }

  /** Stops listening (the channel and the page's hide); a lease still held is released. */
  dispose(): void {
    this.release();
    globalThis.removeEventListener?.("pagehide", this.#onHide);
    if (this.#channel) {
      this.#channel.onmessage = null;
      this.#channel.close();
    }
  }

  /**
   * Gives the lease up if this instance holds it (the page is hiding: a reload must not make the next start wait out
   * the lease). The work in progress is not stopped; it just no longer holds anything.
   */
  release(): void {
    if (!this.#holding) return;
    this.#holding = false;
    try {
      if (this.#read()?.owner === this.#owner) this.#storage.removeItem(LEASE_KEY);
    } catch {
      // The lease then expires by itself.
    }
    this.#channel?.postMessage("released");
  }

  async request<T>(
    _name: string,
    options: { readonly ifAvailable?: boolean; readonly signal?: AbortSignal },
    callback: (granted: boolean) => Promise<T>,
  ): Promise<T> {
    for (;;) {
      if (options.signal?.aborted) throw new Error("AbortError");
      if (!this.#busy) {
        this.#busy = true;
        let acquired = false;
        try {
          // A storage that throws rejects here, before the callback ran: the caller fails closed.
          acquired = await this.#tryAcquire();
        } finally {
          if (!acquired) {
            this.#busy = false;
            this.#wakeAll();
          }
        }
        if (acquired) return this.#hold(callback);
      }
      if (options.ifAvailable) return callback(false);
      await this.#waitForChange(options.signal);
    }
  }

  async #hold<T>(callback: (granted: boolean) => Promise<T>): Promise<T> {
    this.#holding = true;
    const renew = setInterval(
      () => {
        try {
          // Only while it is still ours: a lease that lapsed and was taken is not overwritten (the work in progress
          // cannot be stopped, but it must not take the lease back from the instance that has it).
          if (this.#read()?.owner === this.#owner) this.#write();
        } catch {
          // A failed renewal lets the lease expire; the work in progress still finishes.
        }
      },
      Math.max(1, Math.floor(this.#ttlMs / 3)),
    );
    try {
      return await callback(true);
    } finally {
      clearInterval(renew);
      this.release();
      this.#busy = false;
      this.#wakeAll();
    }
  }

  async #tryAcquire(): Promise<boolean> {
    const current = this.#read();
    if (current && current.owner !== this.#owner && current.expires > this.#now()) return false;
    this.#write();
    if (this.#settleMs > 0) await this.#sleep(this.#settleMs);
    return this.#read()?.owner === this.#owner;
  }

  #read(): Lease | null {
    const raw = this.#storage.getItem(LEASE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<Lease> | null;
      return parsed && typeof parsed.owner === "string" && typeof parsed.expires === "number"
        ? { owner: parsed.owner, expires: parsed.expires }
        : null;
    } catch {
      return null;
    }
  }

  #write(): void {
    this.#storage.setItem(LEASE_KEY, JSON.stringify({ owner: this.#owner, expires: this.#now() + this.#ttlMs }));
  }

  #wakeAll(): void {
    for (const wake of [...this.#wake]) wake();
  }

  #waitForChange(signal: AbortSignal | undefined): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        this.#wake.delete(done);
        signal?.removeEventListener("abort", abort);
        resolve();
      };
      const abort = () => {
        clearTimeout(timer);
        this.#wake.delete(done);
        reject(new Error("AbortError"));
      };
      const timer = setTimeout(done, this.#pollMs);
      this.#wake.add(done);
      signal?.addEventListener("abort", abort, { once: true });
    });
  }
}
