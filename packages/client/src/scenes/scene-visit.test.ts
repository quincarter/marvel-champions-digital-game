import { describe, expect, test, vi } from "vitest";
import type Phaser from "phaser";
import { isVisitEnded } from "../router/route-visit.js";
import { SceneVisitSlot } from "./scene-visit.js";

/** A scene with only the shutdown event the slot listens to. */
function fakeScene(): { scene: Phaser.Scene; shutdown: () => void } {
  const listeners: (() => void)[] = [];
  const scene = {
    events: { once: (_event: string, fn: () => void) => void listeners.push(fn) },
  } as unknown as Phaser.Scene;
  return { scene, shutdown: () => listeners.splice(0).forEach((fn) => fn()) };
}

describe("a routed screen's scene visit", () => {
  test("a page that mounts before the scene's create gets the visit when it opens", async () => {
    const slot = new SceneVisitSlot<{ n: number }>();
    const waiting = slot.when();
    const { scene } = fakeScene();
    slot.open(scene, { n: 1 });
    await expect(waiting).resolves.toEqual({ scene, data: { n: 1 } });
    expect(slot.current?.data.n).toBe(1);
  });

  test("the scene's shutdown closes the visit, and the next create opens a fresh one", async () => {
    const slot = new SceneVisitSlot<{ n: number }>();
    const first = fakeScene();
    slot.open(first.scene, { n: 1 });
    first.shutdown();
    expect(slot.current).toBeNull();
    const second = fakeScene();
    slot.open(second.scene, { n: 2 });
    await expect(slot.when()).resolves.toMatchObject({ data: { n: 2 } });
  });

  test("a page that goes before the scene comes up stops waiting with an AbortError, and is never handed the visit", async () => {
    const slot = new SceneVisitSlot<number>();
    const abort = new AbortController();
    let got = false;
    let finished = false;
    const waiting = slot
      .when(abort.signal)
      .then(() => (got = true))
      .finally(() => (finished = true));
    const reason = new DOMException("The page's route visit ended.", "AbortError");
    abort.abort(reason);
    slot.open(fakeScene().scene, 3);
    await expect(waiting).rejects.toBe(reason);
    expect(isVisitEnded(reason)).toBe(true);
    expect(got).toBe(false);
    expect(finished).toBe(true);
  });

  test("a page whose visit has already ended is turned away at once, even with the scene up", async () => {
    const slot = new SceneVisitSlot<number>();
    slot.open(fakeScene().scene, 3);
    const abort = new AbortController();
    abort.abort();
    const error = await slot.when(abort.signal).catch((e: unknown) => e);
    expect(isVisitEnded(error)).toBe(true);
  });

  test("a page that gets its visit stops listening to its signal, so a later abort does nothing", async () => {
    const slot = new SceneVisitSlot<number>();
    const abort = new AbortController();
    const removed = vi.spyOn(abort.signal, "removeEventListener");
    const waiting = slot.when(abort.signal);
    slot.open(fakeScene().scene, 4);
    await expect(waiting).resolves.toMatchObject({ data: 4 });
    expect(removed).toHaveBeenCalledWith("abort", expect.any(Function));
    abort.abort();
    await expect(waiting).resolves.toMatchObject({ data: 4 });
  });
});
