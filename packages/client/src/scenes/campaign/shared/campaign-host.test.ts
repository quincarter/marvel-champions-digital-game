// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { CampaignHost } from "./campaign-host.js";

const calls: string[] = [];
const region = {
  setRect: vi.fn(),
  rectOf: () => ({ x: 0, y: 0, width: 1, height: 1 }),
  forwardMouseMoves: vi.fn(),
  setHoles: vi.fn(),
};
const routeSet = vi.fn();
let focusStops = new Map<string, unknown>();
const unbindFocus = vi.fn();
let onFocus: (key: string) => void = () => undefined;
const focusKey = vi.fn();
const offArt = vi.fn();
const offLanguage = vi.fn();
let artChanged: () => void = () => undefined;

vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("../../../dom/element-region.js", () => ({
  mountElement: () => ({ element: document.createElement("div"), region }),
}));
vi.mock("../../../dom/card-events.js", () => ({
  CardEvents: class {
    hovered = () => new Map();
    destroy = vi.fn();
  },
}));
vi.mock("../../../dom/dom-ring.js", () => ({ domFocusRing: {} }));
vi.mock("../../../dom/element-stops.js", () => ({
  bindStopFocus: (_root: unknown, handler: (key: string) => void) => {
    onFocus = handler;
    return unbindFocus;
  },
  collectStops: () => [],
  focusStopsOf: () => focusStops,
}));
vi.mock("../../../dom/picture-leases.js", () => ({
  PictureLeases: class {
    begin = () => calls.push("begin");
    end = () => calls.push("end");
    watch = vi.fn();
    dispose = () => calls.push("dispose");
  },
}));
vi.mock("../../../language-change.js", () => ({
  onArtChange: (fn: () => void) => {
    artChanged = fn;
    return offArt;
  },
  onLanguageChange: () => offLanguage,
}));
vi.mock("../../../ui/campaign-chrome.js", () => ({ campaignFrame: () => ({ width: 100, height: 100 }) }));
vi.mock("../../../ui/card-hover-preview.js", () => ({
  HoverPreview: class {
    shownRect = null;
    suppress = vi.fn();
    onDraw = vi.fn();
    destroy = vi.fn();
  },
  resetHoverCards: vi.fn(),
  screenHoverArea: vi.fn(),
}));
vi.mock("../../focus-route.js", () => ({
  FocusRoute: class {
    focused = null;
    set = routeSet;
    focusKey = focusKey;
  },
}));

function fakeScene() {
  const handlers = new Map<string, (() => void)[]>();
  const on = (name: string, fn: () => void) => handlers.set(name, [...(handlers.get(name) ?? []), fn]);
  const off = (name: string, fn: () => void) =>
    handlers.set(
      name,
      (handlers.get(name) ?? []).filter((one) => one !== fn),
    );
  const emit = (name: string) => (handlers.get(name) ?? []).forEach((fn) => fn());
  const scene = {
    sys: { isActive: () => true },
    scale: { gameSize: { width: 100, height: 100 }, on, off },
    events: { once: on },
  } as unknown as Phaser.Scene;
  return { scene, emit, count: (name: string) => (handlers.get(name) ?? []).length };
}

function host(over: Record<string, unknown> = {}) {
  const fake = fakeScene();
  const paint = vi.fn();
  const instance = new CampaignHost(fake.scene, { tag: "div" as const, paint, ...over });
  return { ...fake, host: instance, paint };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  calls.length = 0;
  routeSet.mockReset();
  focusKey.mockReset();
  unbindFocus.mockReset();
  offArt.mockReset();
  offLanguage.mockReset();
  focusStops = new Map([
    ["a", {}],
    ["b", {}],
  ]);
});

describe("CampaignHost", () => {
  it("a draw paints the model, brackets the leases and hands the route the page's stops", async () => {
    const { host: h, paint } = host();
    h.open();
    h.draw();
    expect(paint).toHaveBeenCalledOnce();
    expect(calls).toEqual(["begin"]);
    await settle();
    expect(calls).toEqual(["begin", "end"]);
    expect(routeSet).toHaveBeenCalledWith(["a", "b"], expect.any(Map));
    expect([...h.stops.keys()]).toEqual(["a", "b"]);
  });

  it("arranges the stops as the screen says, and draws nothing before the screen is ready", async () => {
    let ready = false;
    const { host: h, paint } = host({ arrange: (keys: string[]) => [...keys].reverse(), ready: () => ready });
    h.open();
    h.draw();
    expect(paint).not.toHaveBeenCalled();
    ready = true;
    h.draw();
    await settle();
    expect(routeSet).toHaveBeenCalledWith(["b", "a"], expect.any(Map));
  });

  it("only the latest draw wires the stops", async () => {
    const { host: h } = host();
    h.open();
    h.draw();
    h.draw();
    await settle();
    expect(routeSet).toHaveBeenCalledTimes(1);
  });

  it("reads the stops again when a section says it changed its own controls, with no paint", async () => {
    const { host: h, paint } = host({ renderedEvent: "x-rendered" });
    h.open();
    h.draw();
    await settle();
    routeSet.mockClear();
    paint.mockClear();
    h.element.dispatchEvent(new CustomEvent("x-rendered"));
    await settle();
    expect(routeSet).toHaveBeenCalledTimes(1);
    expect(paint).not.toHaveBeenCalled();
  });

  it("a native focus moves the route, but a pointer press does not", () => {
    const { host: h } = host();
    h.open();
    onFocus("b");
    expect(focusKey).toHaveBeenCalledWith("b");
    h.element.dispatchEvent(new Event("pointerdown"));
    onFocus("a");
    expect(focusKey).toHaveBeenCalledTimes(1);
  });

  it("redraws on the screen's resize and on an art change, while the scene is active", () => {
    const { host: h, paint, emit } = host();
    h.open();
    emit("resize");
    artChanged();
    expect(paint).toHaveBeenCalledTimes(2);
  });

  it("the visit's signal aborts on leave and on shutdown, and a later visit has a fresh one", () => {
    const { host: h, emit, count } = host();
    h.open();
    const first = h.signal;
    expect(first.aborted).toBe(false);
    h.leave();
    expect(first.aborted).toBe(true);
    expect(count("resize")).toBe(0);
    emit("shutdown");
    h.open();
    expect(h.signal.aborted).toBe(false);
    expect(h.signal).not.toBe(first);
  });

  it("closes everything on shutdown: the owned cleanups, the art and language listeners, the leases and the page", async () => {
    const { host: h, emit, paint } = host();
    const cleanup = vi.fn();
    h.open();
    h.own(cleanup);
    h.draw();
    emit("shutdown");
    expect(cleanup).toHaveBeenCalledOnce();
    expect(offArt).toHaveBeenCalledOnce();
    expect(offLanguage).toHaveBeenCalledOnce();
    expect(unbindFocus).toHaveBeenCalledOnce();
    expect(calls).toContain("dispose");
    expect(h.signal.aborted).toBe(true);
    expect(() => h.element).toThrow();
    // A draw that was waiting does not wire stops of a closed visit, and a late draw does nothing.
    await settle();
    expect(routeSet).not.toHaveBeenCalled();
    paint.mockClear();
    h.draw();
    expect(paint).not.toHaveBeenCalled();
    h.close();
  });
});
