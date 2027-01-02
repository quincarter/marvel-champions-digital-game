import { afterEach, expect, it, vi } from "vitest";
import { inTurn } from "./big-pictures.js";

it("decodes big pictures one at a time, the next one though the last failed, and small ones at once", async () => {
  const big = { width: 2048, height: 2048 };
  let fail = (): void => undefined;
  const first = inTurn(big, () => new Promise<void>((_, reject) => (fail = () => reject(new Error("no")))));
  const second = vi.fn(async () => "second");
  const after = inTurn(big, second);
  await expect(inTurn({ width: 360, height: 510 }, async () => "small")).resolves.toBe("small");
  expect(second).not.toHaveBeenCalled();
  fail();
  await expect(first).rejects.toThrow("no");
  await expect(after).resolves.toBe("second");
});

afterEach(() => vi.useRealTimers());

it("says each second that a big picture is being decoded, until it is done or must be stuck", async () => {
  vi.useFakeTimers();
  const big = { width: 2048, height: 2048 };
  const busy = vi.fn();
  let finish = (): void => undefined;
  const made = inTurn(big, () => new Promise<void>((resolve) => (finish = resolve)), busy);
  await vi.advanceTimersByTimeAsync(5000);
  expect(busy).toHaveBeenCalledTimes(5);
  finish();
  await made;
  await vi.advanceTimersByTimeAsync(5000);
  expect(busy).toHaveBeenCalledTimes(5);
  void inTurn(big, () => new Promise<void>(() => undefined), busy);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(busy).toHaveBeenCalledTimes(35);
  expect(vi.getTimerCount()).toBe(0);
  // And the next one is not held up for good.
  await expect(inTurn(big, async () => "next")).resolves.toBe("next");
});
