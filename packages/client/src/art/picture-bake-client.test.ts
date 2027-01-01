import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The worker that bakes pictures, played by the test. */
class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  readonly asked: { id: number }[] = [];
  readonly terminate = vi.fn();
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(request: { id: number }): void {
    this.asked.push(request);
  }
  say(data: unknown): void {
    this.onmessage?.({ data });
  }
}

describe("waiting for the picture worker", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    FakeWorker.made = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("OffscreenCanvas", class {});
    vi.stubGlobal("document", { baseURI: "http://localhost/" });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps a worker that is still downloading, however slow the line, and gives up one that has gone quiet", async () => {
    const { decodedBakedPicture } = await import("./picture-bake-client.js");
    void decodedBakedPicture("sheet.webp", { width: 2048, height: 2048 }, false).catch(() => undefined);
    const [worker] = FakeWorker.made;
    for (let second = 0; second < 20; second += 1) {
      vi.advanceTimersByTime(1000);
      worker!.say({ id: worker!.asked[0]!.id, bitmap: null, working: true });
    }
    expect(worker!.terminate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(8000);
    expect(worker!.terminate).toHaveBeenCalled();
  });
});
