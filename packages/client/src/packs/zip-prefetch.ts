/**
 * Downloads ahead for the Mod Store's bulk runs (Update all, Install all, Install selected; issue #1363): while one pack
 * installs, the next packs' zips download side by side, so a run of small updates is not one download after another.
 * The installs themselves stay one at a time, in order (each is stored and checked before the next).
 *
 * `fetch` hands a prefetched zip over once, as a fresh response that streams: the bytes already in, then the rest as they
 * arrive, so an install that reaches a download still going shows its progress (#860). Anything not prefetched (or whose
 * prefetch failed) is fetched as usual. The install still checks the bytes' size and checksum against the catalog, so a prefetched zip is
 * trusted no more than a fetched one. Downloads ahead are capped by count and by bytes held: a zip bigger than the byte
 * cap is never downloaded ahead (its install fetches it at its turn), so what is held ahead never passes the cap.
 *
 * `close` stops every download still going: by the signal where the platform's fetch takes one (web, desktop), and on
 * every platform by dropping what it has and reading no further (Android's native request finishes on its own, and its
 * bytes are thrown away as they land).
 */
import type { FetchLike } from "./catalog.js";

export interface PrefetchItem {
  readonly url: string;
  readonly bytes: number;
}

/** Downloads at once, ahead of the install going on. */
export const PREFETCH_PARALLEL = 3;
/** The most bytes held downloaded but not yet installed. */
export const PREFETCH_MAX_BYTES = 64 * 1024 * 1024;

/** One download ahead: its bytes so far, and whether (and how) it ended. */
interface Held {
  readonly bytes: number;
  readonly chunks: Uint8Array[];
  /** Null until the response is in; then its status. */
  status: number | null;
  done: boolean;
  failed: boolean;
  /** Wakes whoever waits on the next chunk or the end. */
  wake: (() => void) | null;
  /** Taken by an install: its bytes no longer count against the cap. */
  taken: boolean;
  /** The body's reader while it streams, so a close can cancel it at once. */
  reader: ReadableStreamDefaultReader<Uint8Array> | null;
}

export class ZipPrefetch {
  readonly #base: FetchLike;
  readonly #parallel: number;
  readonly #maxBytes: number;
  readonly #waiting: PrefetchItem[] = [];
  readonly #held = new Map<string, Held>();
  readonly #abort = new AbortController();
  #running = 0;
  #heldBytes = 0;
  #closed = false;

  constructor(base: FetchLike, parallel = PREFETCH_PARALLEL, maxBytes = PREFETCH_MAX_BYTES) {
    this.#base = base;
    this.#parallel = parallel;
    this.#maxBytes = maxBytes;
  }

  /** Queues downloads, in the order the run will install them. A url already queued or held is not queued twice. */
  want(items: readonly PrefetchItem[]): void {
    for (const item of items) {
      if (item.bytes > this.#maxBytes) continue;
      if (this.#held.has(item.url) || this.#waiting.some((one) => one.url === item.url)) continue;
      this.#waiting.push(item);
    }
    this.#pump();
  }

  /** The fetch an install uses: a prefetched zip once, else the network. */
  readonly fetch: FetchLike = async (url, init) => {
    // Not started yet: it is fetched now, by the install, and not again ahead of it.
    const at = this.#waiting.findIndex((one) => one.url === url);
    if (at >= 0) this.#waiting.splice(at, 1);
    const held = this.#held.get(url);
    if (!held) return this.#base(url, init);
    this.#held.delete(url);
    this.#release(held);
    while (held.status === null && !held.failed) await this.#next(held);
    if (held.failed || held.status === null || held.status < 200 || held.status >= 300) return this.#base(url, init);
    return new Response(this.#streamOf(held), {
      status: held.status,
      headers: { "content-length": String(held.bytes) },
    });
  };

  /** The bytes downloaded ahead and kept in memory now, for every zip not yet handed to an install. */
  get buffered(): number {
    let total = 0;
    for (const held of this.#held.values()) for (const chunk of held.chunks) total += chunk.byteLength;
    return total;
  }

  /** The run ended: nothing more is downloaded, what is going is stopped, and what is held is dropped. */
  close(): void {
    this.#closed = true;
    this.#waiting.length = 0;
    // The run has ended, so no install is still reading a zip it took: every download still going is stopped (where the
    // platform's fetch takes a signal; Android's native one finishes and is dropped).
    this.#abort.abort();
    // And at once on every platform: what a download no install took has kept is dropped now, and its body is cancelled,
    // rather than when (if ever) a stalled stream that ignores the signal sends its next chunk.
    for (const held of this.#held.values()) {
      if (held.taken) continue;
      held.failed = true;
      held.chunks.length = 0;
      void held.reader?.cancel().catch(() => undefined);
      this.#signal(held);
    }
    this.#held.clear();
    this.#heldBytes = 0;
  }

  #next(held: Held): Promise<void> {
    return new Promise((resolve) => (held.wake = resolve));
  }

  #signal(held: Held): void {
    const wake = held.wake;
    held.wake = null;
    wake?.();
  }

  /** Its bytes stop counting against the cap (taken, or failed), once. */
  #release(held: Held): void {
    if (held.taken) return;
    held.taken = true;
    if (!this.#closed) this.#heldBytes -= held.bytes;
    this.#pump();
  }

  /** The bytes in so far, then the rest as they arrive. */
  #streamOf(held: Held): ReadableStream<Uint8Array> {
    let sent = 0;
    return new ReadableStream<Uint8Array>({
      pull: async (controller) => {
        while (sent >= held.chunks.length && !held.done && !held.failed) await this.#next(held);
        if (sent < held.chunks.length) {
          controller.enqueue(held.chunks[sent]!);
          held.chunks[sent++] = new Uint8Array(0);
          return;
        }
        if (held.failed) controller.error(new Error("The download stopped"));
        else controller.close();
      },
    });
  }

  /** The run closed and no install took this download: nothing more of it is wanted. */
  #orphaned(held: Held): boolean {
    return this.#closed && !held.taken;
  }

  #pump(): void {
    while (!this.#closed && this.#running < this.#parallel && this.#waiting.length > 0) {
      const next = this.#waiting[0]!;
      if (this.#heldBytes + next.bytes > this.#maxBytes) return;
      this.#waiting.shift();
      this.#start(next);
    }
  }

  #start(item: PrefetchItem): void {
    this.#running++;
    this.#heldBytes += item.bytes;
    const held: Held = {
      bytes: item.bytes,
      chunks: [],
      status: null,
      done: false,
      failed: false,
      wake: null,
      taken: false,
      reader: null,
    };
    this.#held.set(item.url, held);
    void (async () => {
      try {
        const response = await this.#base(item.url, { maxBytes: item.bytes, signal: this.#abort.signal });
        // Closed while the request was going (a platform that ignores the signal): nothing is kept or read.
        if (this.#orphaned(held)) {
          void response.body?.cancel().catch(() => undefined);
          throw new Error("The run ended");
        }
        // An error answer's body is never kept: the install fetches it again itself.
        if (response.status < 200 || response.status >= 300) {
          void response.body?.cancel().catch(() => undefined);
          throw new Error(`Download failed (${response.status})`);
        }
        held.status = response.status;
        this.#signal(held);
        const reader = response.body?.getReader();
        held.reader = reader ?? null;
        if (!reader) {
          const data = new Uint8Array(await response.arrayBuffer());
          if (this.#orphaned(held)) throw new Error("The run ended");
          held.chunks.push(data);
        } else {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (this.#orphaned(held)) {
              void reader.cancel().catch(() => undefined);
              throw new Error("The run ended");
            }
            held.chunks.push(value);
            this.#signal(held);
          }
        }
        held.done = true;
      } catch {
        held.failed = true;
        // A failed download holds nothing: what came in before it failed is dropped (an install streaming it fails, as on
        // any broken download), and it no longer counts against the cap.
        held.chunks.length = 0;
        this.#release(held);
      } finally {
        this.#running--;
        this.#signal(held);
        this.#pump();
      }
    })();
  }
}
