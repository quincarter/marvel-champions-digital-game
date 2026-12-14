/**
 * Lets the live-room worker ask a room server on the player's own network (#956) through the page. Once the player has
 * allowed the local network, Chrome and Edge let an https page send requests to an `http://` server there, and let a
 * worker open a WebSocket to it, but still block the worker's requests as insecure content.
 */
import { onOwnNetwork } from "./own-network.js";

export interface PageFetchRequest {
  readonly kind: "page-fetch";
  readonly id: number;
  readonly url: string;
  readonly method: string;
  readonly headers: readonly (readonly [string, string])[];
  readonly body: string | null;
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
  readonly #post: (request: PageFetchRequest) => void;
  readonly #secure: boolean;
  readonly #waiting = new Map<number, { resolve: (response: Response) => void; reject: (error: Error) => void }>();
  #next = 0;

  /** `secure`: this worker belongs to an https page. */
  constructor(post: (request: PageFetchRequest) => void, secure: boolean) {
    this.#post = post;
    this.#secure = secure;
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!this.#secure || !url.startsWith("http:") || !onOwnNetwork(url)) return globalThis.fetch(input, init);
    const request = new Request(input, init);
    const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
    const id = ++this.#next;
    return new Promise<Response>((resolve, reject) => {
      this.#waiting.set(id, { resolve, reject });
      const stop = () => {
        if (this.#waiting.delete(id)) reject(new DOMException("aborted", "AbortError"));
      };
      if (request.signal.aborted) return stop();
      request.signal.addEventListener("abort", stop, { once: true });
      this.#post({ kind: "page-fetch", id, url, method: request.method, headers: [...request.headers], body });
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

/** The page's side. */
export async function answerPageFetch(
  { id, url, method, headers, body }: PageFetchRequest,
  ask: typeof fetch = (...args) => globalThis.fetch(...args),
): Promise<PageFetchAnswer> {
  try {
    const signal = AbortSignal.timeout(PAGE_FETCH_MS);
    const response = await ask(url, { method, headers: headers.map(pair), body, signal });
    const said = await response.arrayBuffer();
    return { kind: "page-fetch-answer", id, status: response.status, headers: [...response.headers], body: said };
  } catch {
    return { kind: "page-fetch-answer", id, status: null, headers: [], body: new ArrayBuffer(0) };
  }
}
