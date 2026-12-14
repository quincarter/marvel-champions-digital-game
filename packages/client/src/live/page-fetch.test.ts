import { afterEach, describe, expect, it, vi } from "vitest";
import { answerPageFetch, PageFetch, type PageFetchRequest } from "./page-fetch.js";

const HOME = "http://192.168.1.5:8790";

describe("PageFetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends a request to a home server through the page, and the answer back", async () => {
    const asked: PageFetchRequest[] = [];
    const worker = new PageFetch((request) => asked.push(request), true);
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
    const asked: PageFetchRequest[] = [];
    const worker = new PageFetch((request) => asked.push(request), true);
    const picture = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xfe, 0x00, 0x80]);
    const response = worker.fetch(`${HOME}/branding/logo/x`);
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    worker.answer(await answerPageFetch(asked[0]!, async () => new Response(picture)));
    expect(new Uint8Array(await (await response).arrayBuffer())).toEqual(picture);
  });

  it("fails as fetch does when the page could not get through, and stops when it is aborted", async () => {
    const asked: PageFetchRequest[] = [];
    const worker = new PageFetch((request) => asked.push(request), true);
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
