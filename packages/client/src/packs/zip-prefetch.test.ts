import { describe, expect, it } from "vitest";
import type { FetchLike } from "./catalog.js";
import { ZipPrefetch } from "./zip-prefetch.js";

/** A fetch whose answers the test releases one by one, recording what was asked. */
function gatedFetch() {
  const asked: string[] = [];
  const gates = new Map<string, (status?: number) => void>();
  const fetch: FetchLike = (url) => {
    asked.push(url);
    return new Promise((resolve) => {
      gates.set(url, (status = 200) =>
        resolve(new Response(status === 200 ? new Uint8Array([url.length]) : null, { status })),
      );
    });
  };
  return { fetch, asked, release: (url: string, status?: number) => gates.get(url)?.(status) };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("ZipPrefetch (issue #1363)", () => {
  it("downloads a few at a time, ahead, in order", async () => {
    const net = gatedFetch();
    const prefetch = new ZipPrefetch(net.fetch, 2);
    prefetch.want(["a", "b", "c"].map((url) => ({ url, bytes: 1 })));
    expect(net.asked).toEqual(["a", "b"]);
    net.release("a");
    await tick();
    await tick();
    expect(net.asked).toEqual(["a", "b", "c"]);
  });

  it("hands a prefetched zip over once, then fetches it again", async () => {
    const net = gatedFetch();
    const prefetch = new ZipPrefetch(net.fetch);
    prefetch.want([{ url: "a", bytes: 1 }]);
    net.release("a");
    const first = await prefetch.fetch("a");
    expect([...new Uint8Array(await first.arrayBuffer())]).toEqual([1]);
    expect(first.headers.get("content-length")).toBe("1");
    const again = prefetch.fetch("a");
    expect(net.asked).toEqual(["a", "a"]);
    net.release("a");
    expect((await again).status).toBe(200);
  });

  it("waits on a download still going instead of starting a second", async () => {
    const net = gatedFetch();
    const prefetch = new ZipPrefetch(net.fetch);
    prefetch.want([{ url: "a", bytes: 1 }]);
    const taken = prefetch.fetch("a");
    net.release("a");
    expect((await taken).status).toBe(200);
    expect(net.asked).toEqual(["a"]);
  });

  it("fetches as usual when the prefetch failed, and for anything not asked ahead", async () => {
    const net = gatedFetch();
    const prefetch = new ZipPrefetch(net.fetch);
    prefetch.want([{ url: "a", bytes: 1 }]);
    net.release("a", 404);
    const retry = prefetch.fetch("a");
    await tick();
    expect(net.asked).toEqual(["a", "a"]);
    net.release("a");
    expect((await retry).status).toBe(200);
    void prefetch.fetch("other");
    expect(net.asked).toEqual(["a", "a", "other"]);
  });

  it("holds no more than its byte cap ahead, and never downloads a zip bigger than the cap ahead (PR #1368 review)", async () => {
    const net = gatedFetch();
    const prefetch = new ZipPrefetch(net.fetch, 3, 10);
    // The first install is still going (it took nothing from here); a later pack is bigger than the cap.
    prefetch.want([
      { url: "small-1", bytes: 6 },
      { url: "big", bytes: 20 },
      { url: "small-2", bytes: 6 },
    ]);
    expect(net.asked).toEqual(["small-1"]);
    net.release("small-1");
    await tick();
    expect(net.asked).toEqual(["small-1"]);
    expect(prefetch.buffered).toBeLessThanOrEqual(10);
    await prefetch.fetch("small-1");
    expect(net.asked).toEqual(["small-1", "small-2"]);
    // The big one is fetched by its own install, at its turn.
    void prefetch.fetch("big");
    expect(net.asked).toEqual(["small-1", "small-2", "big"]);
  });

  it("starts a queued pack the install reaches first itself, not twice, and nothing after close", async () => {
    const net = gatedFetch();
    const prefetch = new ZipPrefetch(net.fetch, 1);
    prefetch.want(["a", "b", "c"].map((url) => ({ url, bytes: 1 })));
    void prefetch.fetch("b");
    expect(net.asked).toEqual(["a", "b"]);
    prefetch.close();
    net.release("a");
    await tick();
    expect(net.asked).toEqual(["a", "b"]);
  });
});

describe("ZipPrefetch: a download still going when the install reaches it (#860)", () => {
  it("streams what is in, then the rest as it arrives", async () => {
    let push: (chunk: Uint8Array | null) => void = () => {};
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        push = (chunk) => (chunk ? controller.enqueue(chunk) : controller.close());
      },
    });
    const prefetch = new ZipPrefetch(async () => new Response(body, { status: 200 }));
    prefetch.want([{ url: "a", bytes: 3 }]);
    push(new Uint8Array([1]));
    await tick();
    const response = await prefetch.fetch("a");
    const reader = response.body!.getReader();
    expect([...(await reader.read()).value!]).toEqual([1]);
    const next = reader.read();
    push(new Uint8Array([2, 3]));
    expect([...(await next).value!]).toEqual([2, 3]);
    push(null);
    expect((await reader.read()).done).toBe(true);
  });

  it("stops the downloads still going when the run closes, and frees a failed one's share of the cap", async () => {
    const signals: AbortSignal[] = [];
    let fail: () => void = () => {};
    const prefetch = new ZipPrefetch(
      (url, init) => {
        signals.push(init!.signal!);
        if (url === "a") return new Promise((_, reject) => (fail = () => reject(new Error("net"))));
        return new Promise(() => {});
      },
      3,
      10,
    );
    prefetch.want([
      { url: "a", bytes: 8 },
      { url: "b", bytes: 8 },
    ]);
    expect(signals).toHaveLength(1);
    fail();
    await tick();
    await tick();
    expect(signals).toHaveLength(2);
    prefetch.close();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });
});

describe("ZipPrefetch: downloads that fail part way (PR #1368 review)", () => {
  it("keeps none of their bytes, however many fail, and goes on within the cap", async () => {
    const started: string[] = [];
    const prefetch = new ZipPrefetch(
      async (url) => {
        started.push(url);
        // Half the zip arrives, then the connection drops.
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array(5));
            setTimeout(() => controller.error(new Error("reset")), 0);
          },
        });
        return new Response(body, { status: 200 });
      },
      1,
      10,
    );
    prefetch.want(["a", "b", "c", "d"].map((url) => ({ url, bytes: 10 })));
    for (let i = 0; i < 20 && started.length < 4; i++) await tick();
    for (let i = 0; i < 5; i++) await tick();
    expect(started).toEqual(["a", "b", "c", "d"]);
    expect(prefetch.buffered).toBe(0);
  });

  it("keeps no body of an error answer", async () => {
    const prefetch = new ZipPrefetch(async () => new Response(new Uint8Array(8), { status: 500 }));
    prefetch.want([{ url: "a", bytes: 8 }]);
    for (let i = 0; i < 5; i++) await tick();
    expect(prefetch.buffered).toBe(0);
  });
});

describe("ZipPrefetch: a platform fetch that ignores the abort (PR #1368 review)", () => {
  it("keeps nothing that arrives after the run closed, and reads no further", async () => {
    let push: (chunk: Uint8Array) => void = () => {};
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        push = (chunk) => controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    let answer: (response: Response) => void = () => {};
    const late = new Promise<Response>((resolve) => (answer = resolve));
    const prefetch = new ZipPrefetch((url) => (url === "streaming" ? Promise.resolve(new Response(body)) : late));
    prefetch.want([
      { url: "streaming", bytes: 4 },
      { url: "late", bytes: 4 },
    ]);
    push(new Uint8Array([1]));
    await tick();
    prefetch.close();
    // Cancelled by the close itself: the body takes no more chunks.
    expect(() => push(new Uint8Array([2]))).toThrow();
    await tick();
    await tick();
    expect(cancelled).toBe(true);
    // The other answers only after the close: its body is cancelled, not read.
    let lateCancelled = false;
    answer(
      new Response(
        new ReadableStream({
          cancel() {
            lateCancelled = true;
          },
        }),
      ),
    );
    await tick();
    await tick();
    expect(lateCancelled).toBe(true);
    expect(prefetch.buffered).toBe(0);
  });
});

describe("ZipPrefetch: a stalled download when the run closes (PR #1368 review)", () => {
  it("drops its bytes and cancels its body at once, without waiting for another chunk", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(6));
        // Then nothing more ever arrives, and the signal is ignored.
      },
      cancel() {
        cancelled = true;
      },
    });
    const prefetch = new ZipPrefetch(async () => new Response(body));
    prefetch.want([{ url: "stalled", bytes: 10 }]);
    await tick();
    await tick();
    expect(prefetch.buffered).toBe(6);
    prefetch.close();
    expect(prefetch.buffered).toBe(0);
    await tick();
    expect(cancelled).toBe(true);
  });
});
