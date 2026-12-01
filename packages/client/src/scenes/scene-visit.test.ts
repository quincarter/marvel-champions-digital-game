import { describe, expect, test } from "vitest";
import type Phaser from "phaser";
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

  test("a page that goes before the scene comes up stops waiting, and is never handed the visit", async () => {
    const slot = new SceneVisitSlot<number>();
    const abort = new AbortController();
    let got = false;
    void slot.when(abort.signal).then(() => (got = true));
    abort.abort();
    slot.open(fakeScene().scene, 3);
    await Promise.resolve();
    expect(got).toBe(false);
  });
});
