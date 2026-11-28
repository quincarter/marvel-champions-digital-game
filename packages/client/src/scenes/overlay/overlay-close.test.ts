import { describe, expect, it, vi } from "vitest";
import { OverlayClose } from "./overlay-close.js";

/** A scene whose stop is queued until `flush`, as Phaser's scene manager does. */
function queuedScene(active = true) {
  const shutdown: (() => void)[] = [];
  let queued = false;
  const state = { active };
  const scene = {
    input: { enabled: true, keyboard: { enabled: true } },
    events: { once: (_: string, listener: () => void) => shutdown.push(listener) },
    scene: { stop: vi.fn(() => (queued = true)) },
    sys: { isActive: () => state.active },
  };
  return {
    scene,
    flush: () => {
      if (!queued) return;
      queued = false;
      state.active = false;
      for (const listener of shutdown.splice(0)) listener();
    },
  };
}

describe("OverlayClose", () => {
  it("is closing at once, with pointer and keyboard off, while the stop is still queued", () => {
    const { scene } = queuedScene();
    const close = new OverlayClose(scene);
    close.close();
    expect(close.closing).toBe(true);
    expect(scene.input.enabled).toBe(false);
    expect(scene.input.keyboard.enabled).toBe(false);
  });

  it("stops once and runs `after` once, only after the shutdown", () => {
    const { scene, flush } = queuedScene();
    const close = new OverlayClose(scene);
    const after = vi.fn();
    expect(close.close(after)).toBe(true);
    expect(close.close(after)).toBe(false);
    expect(close.close(vi.fn())).toBe(false);
    expect(scene.scene.stop).toHaveBeenCalledTimes(1);
    expect(after).not.toHaveBeenCalled();
    flush();
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("gives the scene its input back at the shutdown, for a run of the same key", () => {
    const { scene, flush } = queuedScene();
    const close = new OverlayClose(scene);
    close.close();
    flush();
    expect(scene.input.enabled).toBe(true);
    expect(scene.input.keyboard.enabled).toBe(true);
    close.reset();
    expect(close.closing).toBe(false);
  });

  it("runs `after` straight away for a scene that is not active, still once", () => {
    const { scene } = queuedScene(false);
    const close = new OverlayClose(scene);
    const after = vi.fn();
    close.close(after);
    close.close(after);
    expect(after).toHaveBeenCalledTimes(1);
    expect(scene.scene.stop).not.toHaveBeenCalled();
  });
});
