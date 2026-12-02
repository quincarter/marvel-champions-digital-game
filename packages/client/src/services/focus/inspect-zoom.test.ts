import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZOOM_HOLD_MS } from "../../view/inspect-hold.js";
import { InspectZoom, type InspectInput } from "./inspect-zoom.js";

let now = 0;
const PAGE = { page: "A" };
const PAD: InspectInput = { source: "pad", pad: 0, button: 3 };
const KEY: InspectInput = { source: "key" };

function zoomOf(opts: { owns?: () => boolean; enabled?: () => boolean } = {}) {
  const onZoom = vi.fn();
  const inspect = vi.fn();
  const zoom = new InspectZoom<object>({
    onZoom: () => onZoom,
    enabled: opts.enabled ?? (() => true),
    owns: opts.owns ?? (() => true),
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
    expect(zoom.press(PAD, PAGE)).toBe(true);
    wait(100);
    zoom.release(PAD);
    expect(inspect).toHaveBeenCalledTimes(1);
    wait(ZOOM_HOLD_MS);
    expect(onZoom).not.toHaveBeenCalled();
  });

  it("a hold zooms, and its release closes the zoom without inspecting", () => {
    const { zoom, onZoom, inspect } = zoomOf();
    zoom.press(KEY, PAGE);
    wait(ZOOM_HOLD_MS + 10);
    expect(onZoom).toHaveBeenLastCalledWith(true);
    // A key's auto-repeat and the other input's press are ignored meanwhile.
    expect(zoom.press(KEY, PAGE)).toBe(true);
    zoom.release(PAD);
    expect(zoom.zooming).toBe(true);
    zoom.release(KEY);
    expect(onZoom).toHaveBeenLastCalledWith(false);
    expect(inspect).not.toHaveBeenCalled();
  });

  it("a page blocked mid-hold drops it, and a page with the zoom off inspects at once", () => {
    let owns = true;
    const held = zoomOf({ owns: () => owns });
    held.zoom.press(PAD, PAGE);
    owns = false;
    wait(ZOOM_HOLD_MS + 10);
    expect(held.onZoom).not.toHaveBeenCalledWith(true);
    held.zoom.release(PAD);
    expect(held.inspect).not.toHaveBeenCalled();
    const off = zoomOf({ enabled: () => false });
    expect(off.zoom.press(PAD, PAGE)).toBe(false);
  });

  it("a page that loses the input and has it back before the release still drops the tap (#1115 review)", () => {
    let owns = true;
    const { zoom, onZoom, inspect } = zoomOf({ owns: () => owns });
    zoom.press(PAD, PAGE);
    wait(20);
    owns = false;
    wait(20);
    owns = true;
    wait(ZOOM_HOLD_MS);
    zoom.release(PAD);
    expect(onZoom).not.toHaveBeenCalled();
    expect(inspect).not.toHaveBeenCalled();
    expect(zoom.owner).toBeNull();
  });

  it("only the pad and button that pressed end the gesture; another pad's release is ignored (#1115 review)", () => {
    const { zoom, onZoom, inspect } = zoomOf();
    zoom.press(PAD, PAGE);
    wait(ZOOM_HOLD_MS + 10);
    zoom.release({ source: "pad", pad: 1, button: 3 });
    zoom.release({ source: "pad", pad: 0, button: 0 });
    expect(zoom.zooming).toBe(true);
    zoom.release(PAD);
    expect(onZoom).toHaveBeenLastCalledWith(false);
    expect(inspect).not.toHaveBeenCalled();
  });

  it("its pad leaving drops the gesture; another pad leaving does not", () => {
    const { zoom, onZoom } = zoomOf();
    zoom.press(PAD, PAGE);
    wait(ZOOM_HOLD_MS + 10);
    zoom.cancelPad(1);
    expect(zoom.zooming).toBe(true);
    zoom.cancelPad(0);
    expect(onZoom).toHaveBeenLastCalledWith(false);
    expect(zoom.zooming).toBe(false);
  });

  it("the window losing focus while zoomed closes the zoom", () => {
    const { zoom, onZoom } = zoomOf();
    zoom.press(PAD, PAGE);
    wait(ZOOM_HOLD_MS + 10);
    zoom.cancel();
    expect(onZoom).toHaveBeenLastCalledWith(false);
    expect(zoom.zooming).toBe(false);
  });
});
