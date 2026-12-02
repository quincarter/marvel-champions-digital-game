import { describe, expect, test } from "vitest";
import { DrawWaiters } from "./draw-waiters.js";

describe("a routed page's waits for its next draw", () => {
  test("a wait resolves true once the draw settles", async () => {
    const waiters = new DrawWaiters();
    const wait = waiters.next(() => true);
    waiters.drawn();
    await expect(wait).resolves.toBe(true);
  });

  test("leaving while a draw is pending settles the wait false instead of leaving it pending", async () => {
    const waiters = new DrawWaiters();
    let finished = false;
    const wait = waiters.next(() => true).finally(() => (finished = true));
    waiters.gone();
    await expect(wait).resolves.toBe(false);
    expect(finished).toBe(true);
  });

  test("a restart while a draw is pending: the old visit's wait is false even when the new visit's draw settles it", async () => {
    const waiters = new DrawWaiters();
    let oldAlive = true;
    const old = waiters.next(() => oldAlive);
    oldAlive = false;
    const fresh = waiters.next(() => true);
    waiters.drawn();
    await expect(old).resolves.toBe(false);
    await expect(fresh).resolves.toBe(true);
  });

  test("a wait asked for after the visit ended is false at once", async () => {
    await expect(new DrawWaiters().next(() => false)).resolves.toBe(false);
  });
});
