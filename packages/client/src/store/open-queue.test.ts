import { describe, expect, test, vi } from "vitest";
import { OpenQueue } from "./open-queue.js";

describe("OpenQueue prepare failures (#1106 review)", () => {
  test("a prepare that throws synchronously rejects the open and releases its abort listener, and a later open still runs", async () => {
    const queue = new OpenQueue();
    const control = new AbortController();
    const removed = vi.spyOn(control.signal, "removeEventListener");
    const entered: string[] = [];
    const boom = new Error("prepare threw");
    const first = queue.run(
      () => {
        throw boom;
      },
      async () => {
        entered.push("first");
      },
      control.signal,
    );
    await expect(first).rejects.toBe(boom);
    expect(removed).toHaveBeenCalledWith("abort", expect.any(Function));
    // The abandoned check is gone: aborting later does nothing, and the next open reaches the host.
    control.abort();
    const second = queue.run(
      async () => undefined,
      async () => {
        entered.push("second");
      },
    );
    expect(await second).toBe(true);
    expect(entered).toEqual(["second"]);
  });
});
