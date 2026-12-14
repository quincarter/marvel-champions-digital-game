/**
 * Lets the live-room worker ask a room server on the player's own network (#956) through the page. Once the player has
 * allowed the local network, Chrome and Edge let an https page send requests to an `http://` server there, and let a
 * worker open a WebSocket to it, but still block the worker's requests as insecure content.
 */
import { readCapped } from "./capped-body.js";
import { onOwnNetwork } from "./own-network.js";

export interface PageFetchRequest {
  readonly kind: "page-fetch";
  readonly id: number;
  readonly url: string;
  readonly method: string;
  readonly headers: readonly (readonly [string, string])[];
  readonly body: string | null;
  /** How redirects are handled, as `fetch` has it; absent: the default (follow). */
  readonly redirect?: RequestRedirect;
  /** The page stops reading the answer past this many bytes, and fails the request. Absent: it reads all of it. */
  readonly limit?: number;
}

/** What a request that wants the answer capped passes as `init`: plain `fetch` ignores `maxBytes`. */
export type CappedInit = RequestInit & { readonly maxBytes?: number };
export type CappedFetch = (input: string, init?: CappedInit) => Promise<Response>;

/** The worker no longer wants the answer: the page stops asking the server. */
export interface PageFetchAbort {
  readonly kind: "page-fetch-abort";
  readonly id: number;
}

/** `status` null: the request failed. */
export interface PageFetchAnswer {
  readonly kind: "page-fetch-answer";
  readonly id: number;
  readonly status: number | null;
  readonly headers: readonly (readonly [string, string])[];
  /** As it came: a server's picture (#1454) is no text. */
  readonly body: ArrayBuffer;
}

/** Nothing on the page keeps a request longer than this. */
const PAGE_FETCH_MS = 15_000;
/** Statuses a `Response` may not have a body with. */
const NO_BODY: ReadonlySet<number> = new Set([204, 205, 304]);

/** The worker's side: `fetch` as ever, but for a server only the page can reach. */
export class PageFetch {
  readonly #post: (request: PageFetchRequest | PageFetchAbort) => void;
  readonly #secure: boolean;
  readonly #waiting = new Map<number, { resolve: (response: Response) => void; reject: (error: Error) => void }>();
  #next = 0;

  /** `secure`: this worker belongs to an https page. */
  constructor(post: (request: PageFetchRequest | PageFetchAbort) => void, secure: boolean) {
    this.#post = post;
    this.#secure = secure;
  }

  readonly fetch: typeof fetch & CappedFetch = async (input: RequestInfo | URL, init?: CappedInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!this.#secure || !url.startsWith("http:") || !onOwnNetwork(url)) return globalThis.fetch(input, init);
    const request = new Request(input, init);
    const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
    const id = ++this.#next;
    return new Promise<Response>((resolve, reject) => {
      this.#waiting.set(id, { resolve, reject });
      const stop = () => {
        if (!this.#waiting.delete(id)) return;
        this.#post({ kind: "page-fetch-abort", id });
        reject(new DOMException("aborted", "AbortError"));
      };
      if (request.signal.aborted) return stop();
      request.signal.addEventListener("abort", stop, { once: true });
      this.#post({
        kind: "page-fetch",
        id,
        url,
        method: request.method,
        headers: [...request.headers],
        body,
        ...(init?.redirect ? { redirect: init.redirect } : {}),
        ...(init?.maxBytes !== undefined ? { limit: init.maxBytes } : {}),
      });
    });
  };

  answer({ id, status, headers, body }: PageFetchAnswer): void {
    const waiting = this.#waiting.get(id);
    if (!this.#waiting.delete(id) || !waiting) return;
    if (status === null) waiting.reject(new TypeError("Failed to fetch"));
    else waiting.resolve(new Response(NO_BODY.has(status) ? null : body, { status, headers: [...headers].map(pair) }));
  }
}

const pair = ([name, value]: readonly [string, string]): [string, string] => [name, value];

/** The requests the page is making for the worker, to stop one the worker gave up on. */
const running = new Map<number, AbortController>();

/** The worker gave up on request `id`: the page stops asking the server. */
export function abortPageFetch(id: number): void {
  running.get(id)?.abort();
}

/** The page's side. */
export async function answerPageFetch(
  { id, url, method, headers, body, redirect, limit }: PageFetchRequest,
  ask: typeof fetch = (...args) => globalThis.fetch(...args),
): Promise<PageFetchAnswer> {
  const stop = new AbortController();
  running.set(id, stop);
  const late = setTimeout(() => stop.abort(), PAGE_FETCH_MS);
  try {
    const response = await ask(url, {
      method,
      headers: headers.map(pair),
      body,
      signal: stop.signal,
      ...(redirect ? { redirect } : {}),
    });
    const said = limit === undefined ? await response.arrayBuffer() : (await readCapped(response, limit))?.buffer;
    if (said === undefined) return failed(id);
    return { kind: "page-fetch-answer", id, status: response.status, headers: [...response.headers], body: said };
  } catch {
    return failed(id);
  } finally {
    clearTimeout(late);
    // A worker started anew counts from the same numbers.
    if (running.get(id) === stop) running.delete(id);
  }
}

const failed = (id: number): PageFetchAnswer => ({
  kind: "page-fetch-answer",
  id,
  status: null,
  headers: [],
  body: new ArrayBuffer(0),
});
