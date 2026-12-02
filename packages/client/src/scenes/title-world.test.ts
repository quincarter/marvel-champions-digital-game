import { afterEach, describe, expect, it, vi } from "vitest";
import { setColorScheme } from "../view/color-scheme.js";
import { watchTitleWorld } from "./title-world.js";

vi.mock("../packs/pack-updates.js", () => ({
  CHECK_INTERVAL_MS: 1000,
  checkPackUpdates: async () => {},
  onPackUpdateCount: () => () => {},
}));

const addEvent = vi.fn();

const fakeScene = () =>
  ({
    sys: { isActive: () => true },
    scale: { on: () => {}, off: () => {} },
    time: { addEvent },
  }) as never;

describe("watchTitleWorld", () => {
  afterEach(() => {
    setColorScheme("light");
    addEvent.mockClear();
    vi.useRealTimers();
  });

  it("keeps its pack-update poll off the Phaser clock, so the Title can rest and the loop can sleep", () => {
    vi.useFakeTimers();
    const stop = watchTitleWorld(
      fakeScene(),
      () => {},
      () => {},
    );
    expect(addEvent).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(1);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("redraws the Title when the color scheme flips, so the theme icon follows", () => {
    const redraw = vi.fn();
    const stop = watchTitleWorld(fakeScene(), redraw, () => {});
    setColorScheme("dark");
    expect(redraw).toHaveBeenCalledTimes(1);
    stop();
    setColorScheme("light");
    expect(redraw).toHaveBeenCalledTimes(1);
  });
});
