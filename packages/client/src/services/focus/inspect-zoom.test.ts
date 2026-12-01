import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZOOM_HOLD_MS } from "../../view/inspect-hold.js";
import { InspectZoom } from "./inspect-zoom.js";

let now = 0;
function zoomOf(opts: { blocked?: () => boolean; enabled?: () => boolean } = {}) {
  const onZoom = vi.fn();
  const inspect = vi.fn();
  const zoom = new InspectZoom({
    onZoom: () => onZoom,
    enabled: opts.enabled ?? (() => true),
    blocked: opts.blocked ?? (() => false),
    inspect,
    now: () => now,
  });
  return { zoom, onZoom, inspect };
}

const wait = (ms: number): void => {
  now += ms;
  vi.advanceTimersByTime(ms);
};

beforeEach(() => {
  vi.useFakeTimers();
  now = 0;
});
afterEach(() => vi.useRealTimers());

describe("hold Inspect to zoom on a routed page", () => {
  it("a tap inspects the focused stop on release, and never zooms", () => {
    const { zoom, onZoom, inspect } = zoomOf();
    expect(zoom.press("pad")).toBe(true);
    wait(100);
    zoom.release("pad");
    expect(inspect).toHaveBeenCalledTimes(1);
    wait(ZOOM_HOLD_MS);
    expect(onZoom).not.toHaveBeenCalled();
  });

  it("a hold zooms, and its release closes the zoom without inspecting", () => {
    const { zoom, onZoom, inspect } = zoomOf();
    zoom.press("key");
    wait(ZOOM_HOLD_MS + 10);
    expect(onZoom).toHaveBeenLastCalledWith(true);
    // A key's auto-repeat and the other input's press are ignored meanwhile.
    expect(zoom.press("key")).toBe(true);
    zoom.release("pad");
    expect(zoom.zooming).toBe(true);
    zoom.release("key");
    expect(onZoom).toHaveBeenLastCalledWith(false);
    expect(inspect).not.toHaveBeenCalled();
  });

  it("a page blocked mid-hold drops it, and a page with the zoom off inspects at once", () => {
    let blocked = false;
    const held = zoomOf({ blocked: () => blocked });
    held.zoom.press("pad");
    blocked = true;
    wait(ZOOM_HOLD_MS + 10);
    expect(held.onZoom).not.toHaveBeenCalledWith(true);
    held.zoom.release("pad");
    expect(held.inspect).not.toHaveBeenCalled();
    const off = zoomOf({ enabled: () => false });
    expect(off.zoom.press("pad")).toBe(false);
  });

  it("the window losing focus while zoomed closes the zoom", () => {
    const { zoom, onZoom } = zoomOf();
    zoom.press("pad");
    wait(ZOOM_HOLD_MS + 10);
    zoom.cancel();
    expect(onZoom).toHaveBeenLastCalledWith(false);
    expect(zoom.zooming).toBe(false);
  });
});
