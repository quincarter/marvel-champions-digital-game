import { afterEach, describe, expect, it, vi } from "vitest";
import {
  abortPageFetch,
  answerPageFetch,
  PageFetch,
  type PageFetchAbort,
  type PageFetchRequest,
} from "./page-fetch.js";

const HOME = "http://192.168.1.5:8790";

/** What a worker posts: its requests collected, and the ones it gave up on. */
function posted() {
  const all: (PageFetchRequest | PageFetchAbort)[] = [];
  const asked: PageFetchRequest[] = [];
  const aborted: PageFetchAbort[] = [];
  return {
    asked,
    aborted,
    post: (message: PageFetchRequest | PageFetchAbort) => {
      all.push(message);
      if (message.kind === "page-fetch") asked.push(message);
      else aborted.push(message);
    },
  };
}

describe("PageFetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends a request to a home server through the page, and the answer back", async () => {
    const { asked, post } = posted();
    const worker = new PageFetch(post, true);
    const response = worker.fetch(`${HOME}/room`, { method: "POST", headers: { "x-a": "1" }, body: "{}" });
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    const page = vi.fn(async () => Response.json({ roomId: "r1" }, { status: 201 }));
    worker.answer(await answerPageFetch(asked[0]!, page));
    expect(page).toHaveBeenCalledWith(`${HOME}/room`, expect.objectContaining({ method: "POST", body: "{}" }));
    expect(asked[0]!.headers).toContainEqual(["x-a", "1"]);
    expect((await response).status).toBe(201);
    expect(await (await response).json()).toEqual({ roomId: "r1" });
  });

  it("brings a picture's bytes back as they are", async () => {
    const { asked, post } = posted();
    const worker = new PageFetch(post, true);
    const picture = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xfe, 0x00, 0x80]);
    const response = worker.fetch(`${HOME}/branding/logo/x`);
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    worker.answer(await answerPageFetch(asked[0]!, async () => new Response(picture)));
    expect(new Uint8Array(await (await response).arrayBuffer())).toEqual(picture);
  });

  it("fails as fetch does when the page could not get through, and stops when it is aborted", async () => {
    const { asked, aborted: gaveUp, post } = posted();
    const worker = new PageFetch(post, true);
    const failed = worker.fetch(`${HOME}/health`);
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    worker.answer(
      await answerPageFetch(asked[0]!, async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(failed).rejects.toThrow(TypeError);

    const controller = new AbortController();
    const aborted = worker.fetch(`${HOME}/health`, { signal: controller.signal });
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    controller.abort();
    await expect(aborted).rejects.toThrow("aborted");
    // The page is told, so it stops asking the server.
    expect(gaveUp).toEqual([{ kind: "page-fetch-abort", id: asked[1]!.id }]);
  });

  it("carries redirect and a byte limit to the page, and only when they were asked for", async () => {
    const { asked, post } = posted();
    const worker = new PageFetch(post, true);
    void worker.fetch(`${HOME}/a`, { redirect: "error", maxBytes: 100 } as never).catch(() => undefined);
    void worker.fetch(`${HOME}/b`).catch(() => undefined);
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[0]).toMatchObject({ redirect: "error", limit: 100 });
    expect("redirect" in asked[1]!).toBe(false);
    expect("limit" in asked[1]!).toBe(false);
  });

  it("makes the page stop reading at the limit and fail, and passes redirect on", async () => {
    const request: PageFetchRequest = {
      kind: "page-fetch",
      id: 9,
      url: `${HOME}/big`,
      method: "GET",
      headers: [],
      body: null,
      redirect: "error",
      limit: 8,
    };
    const page = vi.fn(async () => new Response(new Uint8Array(20)));
    const over = await answerPageFetch(request, page);
    expect(over.status).toBeNull();
    expect(page).toHaveBeenCalledWith(request.url, expect.objectContaining({ redirect: "error" }));
    const within = await answerPageFetch({ ...request, limit: 20 }, async () => new Response(new Uint8Array(20)));
    expect(within.status).toBe(200);
    expect(within.body.byteLength).toBe(20);
    // Without a limit the page reads all of it, as before.
    const free = await answerPageFetch(
      { ...request, limit: undefined as never },
      async () => new Response(new Uint8Array(30)),
    );
    expect(free.body.byteLength).toBe(30);
  });

  it("cancels the page's own request when the worker gives up", async () => {
    let signal: AbortSignal | undefined;
    const pending = answerPageFetch(
      { kind: "page-fetch", id: 5, url: `${HOME}/slow`, method: "GET", headers: [], body: null },
      (_url, init) => {
        signal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) =>
          signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))),
        );
      },
    );
    await vi.waitFor(() => expect(signal).toBeDefined());
    abortPageFetch(5);
    expect((await pending).status).toBeNull();
    expect(signal!.aborted).toBe(true);
  });

  it("gives up on a server that does not answer within 15 seconds", async () => {
    vi.useFakeTimers();
    try {
      const pending = answerPageFetch(
        { kind: "page-fetch", id: 6, url: `${HOME}/slow`, method: "GET", headers: [], body: null },
        (_url, init) =>
          new Promise<Response>((_resolve, reject) =>
            init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))),
          ),
      );
      await vi.advanceTimersByTimeAsync(15_000);
      expect((await pending).status).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks by itself for any other server, and wherever the page is no https one", async () => {
    const own = vi.fn(async () => new Response("ok"));
    vi.stubGlobal("fetch", own);
    const post = vi.fn();
    await new PageFetch(post, true).fetch("https://rooms.example.com/health");
    await new PageFetch(post, false).fetch(`${HOME}/health`);
    expect(own).toHaveBeenCalledTimes(2);
    expect(post).not.toHaveBeenCalled();
  });
});
