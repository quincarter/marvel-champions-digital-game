import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BurstReply, BurstRequest } from "./printed-bursts.js";

/** A worker that answers when the test says so. */
class FakeWorker {
  static made: FakeWorker[] = [];
  readonly asked: BurstRequest[] = [];
  onmessage: ((event: { data: BurstReply }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminate = vi.fn();
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(request: BurstRequest): void {
    this.asked.push(request);
  }
  answer(index: number): void {
    this.onmessage?.({ data: { id: this.asked[index]!.id, found: { ATK: FOUND } } });
  }
}
const FOUND = { x: 0.1, top: 0.3, width: 0.2, bright: false };

const scan = (key: string, source = { width: 300, height: 420 }) =>
  ({ key, getSourceImage: () => source }) as unknown as Phaser.Textures.Texture;

/** The scans are copied for the worker, which takes a moment. */
const sent = () => new Promise((resolve) => setTimeout(resolve));

/** The module keeps its worker and what it has read, so each test starts with a new one. */
const load = async () => (await import("./printed-bursts.js")).printedBurstsOf;

beforeEach(() => {
  vi.resetModules();
  FakeWorker.made = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("OffscreenCanvas", class {});
  vi.stubGlobal("createImageBitmap", async () => ({ close: () => {} }));
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({
        canvas: { width: 0, height: 0 },
        clearRect: () => {},
        // As a browser does for a canvas with nothing in it.
        drawImage: (source: { width: number }) => {
          if (!source.width) throw new Error("InvalidStateError");
        },
        getImageData: (_x: number, _y: number, width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4),
        }),
      }),
    }),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("reading scans for their printed bursts", () => {
  it("asks once for each scan, and has the table drawn again once when all are read", async () => {
    const read = await load();
    const [rhino, hulk] = [scan("rhino"), scan("hulk")];
    const redraw = vi.fn();
    expect([read(rhino, "enemy", redraw), read(hulk, "ally", redraw), read(rhino, "enemy", redraw)]).toEqual([
      null,
      null,
      null,
    ]);
    await sent();
    const [worker] = FakeWorker.made;
    expect(worker!.asked).toHaveLength(2);
    worker!.answer(0);
    expect(redraw).not.toHaveBeenCalled();
    worker!.answer(1);
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(read(rhino, "enemy", redraw)).toEqual({ ATK: FOUND });
    expect(worker!.asked).toHaveLength(2);
  });

  it("keeps the places while a sharper copy of the same scan is read", async () => {
    const read = await load();
    read(scan("rhino"), "enemy", () => {});
    await sent();
    FakeWorker.made[0]!.answer(0);
    const redraw = vi.fn();
    expect(read(scan("rhino#full"), "enemy", redraw)).toEqual({ ATK: FOUND });
    await sent();
    expect(FakeWorker.made[0]!.asked).toHaveLength(2);
    // It reads the same, so nothing on the table changes.
    FakeWorker.made[0]!.answer(1);
    expect(redraw).not.toHaveBeenCalled();
  });

  it("reads them itself when the worker breaks, and from then on", async () => {
    const read = await load();
    const redraw = vi.fn();
    const rhino = scan("rhino");
    read(rhino, "enemy", redraw);
    const [worker] = FakeWorker.made;
    worker!.onerror!();
    expect(worker!.terminate).toHaveBeenCalled();
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(read(rhino, "enemy", redraw)).toEqual({ SCH: null, ATK: null });
    expect(read(scan("hulk"), "ally", redraw)).toEqual({ THW: null, ATK: null });
    expect(FakeWorker.made).toHaveLength(1);
  });

  it("still reads the others when the worker breaks after one scan was dropped", async () => {
    const read = await load();
    const redraw = vi.fn();
    const source = { width: 300, height: 420 };
    const hulk = scan("hulk");
    read(scan("rhino", source), "enemy", redraw);
    read(hulk, "ally", redraw);
    source.width = 0;
    FakeWorker.made[0]!.onerror!();
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(read(hulk, "ally", redraw)).toEqual({ THW: null, ATK: null });
    // The next copy of the dropped one is read afresh.
    expect(read(scan("rhino"), "enemy", redraw)).toEqual({ SCH: null, ATK: null });
  });

  it("gives up on a worker that says nothing, not on one that is only slow", async () => {
    vi.useFakeTimers();
    const read = await load();
    const redraw = vi.fn();
    const [rhino, hulk] = [scan("rhino"), scan("hulk")];
    read(rhino, "enemy", redraw);
    read(hulk, "ally", redraw);
    await vi.advanceTimersByTimeAsync(3000);
    const [worker] = FakeWorker.made;
    worker!.answer(0);
    await vi.advanceTimersByTimeAsync(3000);
    expect(worker!.terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1500);
    expect(worker!.terminate).toHaveBeenCalled();
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(read(hulk, "ally", redraw)).toEqual({ THW: null, ATK: null });
  });

  it("keeps the worker when only a scan's copy failed", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("no memory")));
    const read = await load();
    const redraw = vi.fn();
    read(scan("rhino"), "enemy", redraw);
    await vi.advanceTimersByTimeAsync(5000);
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(FakeWorker.made[0]!.terminate).not.toHaveBeenCalled();
  });

  it("reads them itself where there are no workers", async () => {
    vi.stubGlobal("Worker", undefined);
    const read = await load();
    expect(read(scan("rhino"), "enemy", () => {})).toEqual({ SCH: null, ATK: null });
  });
});
