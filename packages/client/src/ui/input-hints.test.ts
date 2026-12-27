import { describe, expect, it, vi } from "vitest";
import { bindInputHints, type HintsHost } from "./input-hints.js";

vi.mock("phaser", () => ({ default: { Scenes: { Events: { UPDATE: "update", SHUTDOWN: "shutdown" } } } }));
const device = vi.hoisted(() => ({
  state: { mode: "keyboard" as const, pad: null, mouseMoving: false },
  listeners: new Set<() => void>(),
}));
vi.mock("../platform/input-device.js", () => ({
  inputDevice: () => device.state,
  onInputDeviceChange: (listener: () => void) => {
    device.listeners.add(listener);
    return () => device.listeners.delete(listener);
  },
}));
const mouseMoving = (moving: boolean): void => {
  device.state = { ...device.state, mouseMoving: moving };
  for (const listener of [...device.listeners]) listener();
};
vi.mock("../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

function host() {
  let now = 0;
  let frame: (() => void) | null = null;
  let end: (() => void) | null = null;
  const h: HintsHost = {
    now: () => now,
    nextFrame: (fn) => {
      frame = fn;
    },
    cancelFrame: (fn) => {
      if (frame === fn) frame = null;
    },
    onEnd: (fn) => {
      end = fn;
    },
    offEnd: (fn) => {
      if (end === fn) end = null;
    },
  };
  return {
    host: h,
    advance: (ms: number) => {
      now += ms;
      const fn = frame;
      frame = null;
      fn?.();
    },
    pending: () => frame !== null,
    finish: () => end?.(),
  };
}

describe("bindInputHints on a host", () => {
  it("delivers a snapshot at once and asks for no frames while nothing is animating", () => {
    const h = host();
    const apply = vi.fn();
    const hints = bindInputHints(h.host, apply);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(h.pending()).toBe(false);
    hints.dispose();
  });

  it("delivers the glyphs fully open once they have finished opening", () => {
    const h = host();
    const apply = vi.fn();
    mouseMoving(true);
    const hints = bindInputHints(h.host, apply);
    while (h.pending()) h.advance(60);
    mouseMoving(false);
    // Frames that step over the end of the animation, as real ones do.
    while (h.pending()) h.advance(70);
    expect(apply.mock.lastCall?.[0].openness).toBe(1);
    hints.dispose();
  });

  it("redelivers on refresh, and stops everything once the host ends", () => {
    const h = host();
    const apply = vi.fn();
    const hints = bindInputHints(h.host, apply);
    hints.refresh();
    expect(apply).toHaveBeenCalledTimes(2);
    h.finish();
    hints.refresh();
    expect(apply).toHaveBeenCalledTimes(2);
  });
});
