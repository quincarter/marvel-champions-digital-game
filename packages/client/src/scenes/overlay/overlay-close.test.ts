import { describe, expect, it, vi } from "vitest";
import { OverlayClose } from "./overlay-close.js";
import { inputLocked, lockInput, releaseInput } from "./silenced-input.js";

/** A scene whose stop is queued until `flush`, as Phaser's scene manager does; `shutdown` stops it from outside. */
function queuedScene(active = true) {
  const shutdown: (() => void)[] = [];
  let queued = false;
  const state = { active };
  const scene = {
    input: { enabled: true, keyboard: { enabled: true } },
    events: { once: (_: string, listener: () => void) => shutdown.push(listener) },
    scene: { stop: vi.fn(() => (queued = true)) },
    sys: { isActive: () => state.active, isPaused: () => false },
  };
  const stopNow = () => {
    state.active = false;
    for (const listener of shutdown.splice(0)) listener();
  };
  return {
    scene,
    stopNow,
    flush: () => {
      if (!queued) return;
      queued = false;
      stopNow();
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
    expect(inputLocked(scene)).toBe(true);
  });

  for (const [name, animated] of [
    ["a plain close", false],
    ["an animated close", true],
  ] as const) {
    describe(name, () => {
      function start(scene: ReturnType<typeof queuedScene>["scene"], close: OverlayClose, after?: () => void) {
        let done: (() => void) | null = null;
        const ok = close.close(after, animated ? (d) => (done = d) : undefined);
        return { ok, play: () => done?.() };
      }

      it("stops once and runs `after` once, only after the shutdown and the release of its own lease", () => {
        const { scene, flush } = queuedScene();
        const close = new OverlayClose(scene);
        let lockedAtAfter: boolean | null = null;
        const after = vi.fn(() => (lockedAtAfter = inputLocked(scene)));
        const first = start(scene, close, after);
        expect(first.ok).toBe(true);
        expect(start(scene, close, after).ok).toBe(false);
        first.play();
        expect(scene.scene.stop).toHaveBeenCalledTimes(1);
        expect(after).not.toHaveBeenCalled();
        flush();
        expect(after).toHaveBeenCalledTimes(1);
        expect(lockedAtAfter).toBe(false);
      });

      it("runs `after` once at an external shutdown, even before the exit finished", () => {
        const { scene, stopNow } = queuedScene();
        const close = new OverlayClose(scene);
        const after = vi.fn();
        start(scene, close, after);
        stopNow();
        stopNow();
        expect(after).toHaveBeenCalledTimes(1);
      });

      it("lets `after` open another pop-up over the scene in the same frame without that lock being undone", () => {
        const { scene, flush } = queuedScene();
        const close = new OverlayClose(scene);
        start(scene, close, () => lockInput(scene)).play();
        flush();
        // The new modal's lease is the only one left, and it holds.
        expect(inputLocked(scene)).toBe(true);
        expect(scene.input.enabled).toBe(false);
      });

      it("runs `after` straight away for a scene that is not active, still once", () => {
        const { scene } = queuedScene(false);
        const close = new OverlayClose(scene);
        const after = vi.fn();
        start(scene, close, after);
        close.close(after);
        expect(after).toHaveBeenCalledTimes(1);
        expect(scene.scene.stop).not.toHaveBeenCalled();
      });
    });
  }

  it("does not stop the scene until the exit has played", () => {
    const { scene } = queuedScene();
    const close = new OverlayClose(scene);
    let done: (() => void) | null = null;
    close.close(undefined, (d) => (done = d));
    expect(scene.scene.stop).not.toHaveBeenCalled();
    done!();
    expect(scene.scene.stop).toHaveBeenCalledTimes(1);
  });

  describe("taking the exit back", () => {
    it("gives input back through the lease when nothing else holds the scene, and returns the pending `after`", () => {
      const { scene } = queuedScene();
      const close = new OverlayClose(scene);
      const after = vi.fn();
      close.close(after, () => undefined);
      expect(close.cancel()).toBe(after);
      expect(close.closing).toBe(false);
      expect(scene.input.enabled).toBe(true);
      expect(scene.input.keyboard.enabled).toBe(true);
    });

    it("leaves a modal opened over it in charge: A closing, B leasing over A, A cancelling, B closing", () => {
      const { scene } = queuedScene();
      const close = new OverlayClose(scene);
      close.close(undefined, () => undefined);
      const b = lockInput(scene);
      close.cancel();
      // Neither keyboard nor pointer reaches A while B is up.
      expect(scene.input.enabled).toBe(false);
      expect(scene.input.keyboard.enabled).toBe(false);
      releaseInput([b]);
      expect(scene.input.enabled).toBe(true);
      expect(scene.input.keyboard.enabled).toBe(true);
    });

    it("a cancelled exit that finishes later does nothing, and a new close works again", () => {
      const { scene } = queuedScene();
      const close = new OverlayClose(scene);
      let done: (() => void) | null = null;
      close.close(undefined, (d) => (done = d));
      close.cancel();
      done!();
      expect(scene.scene.stop).not.toHaveBeenCalled();
      expect(close.close()).toBe(true);
    });
  });

  it("is closed for good once reset is not called: a second close is refused", () => {
    const { scene } = queuedScene();
    const close = new OverlayClose(scene);
    close.close();
    expect(close.close()).toBe(false);
    close.reset();
    expect(close.closing).toBe(false);
  });
});
