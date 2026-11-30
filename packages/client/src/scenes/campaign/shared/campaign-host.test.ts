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
let routeOptions: { blocked?: () => boolean } = {};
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
    constructor(_scene: unknown, options: { blocked?: () => boolean }) {
      routeOptions = options;
    }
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

  it("leaving stops draws, art redraws, pending render callbacks, input and the route", async () => {
    const { host: h, paint, emit } = host({ route: () => ({}) });
    h.open();
    h.draw();
    h.leave();
    // The draw already waiting does not wire stops for a leaving screen.
    await settle();
    expect(routeSet).not.toHaveBeenCalled();
    paint.mockClear();
    h.draw();
    artChanged();
    emit("resize");
    expect(paint).not.toHaveBeenCalled();
    // A press never reaches a control under the page; the route is blocked.
    const reached = vi.fn();
    const child = document.createElement("button");
    h.element.append(child);
    child.addEventListener("click", reached);
    child.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(reached).not.toHaveBeenCalled();
    expect(h.route).toBeDefined();
    expect(routeOptions.blocked?.()).toBe(true);
    // The last frame and its picture holds stay until shutdown.
    expect(calls).not.toContain("dispose");
    emit("shutdown");
    expect(calls).toContain("dispose");
  });

  it("an accepted navigation ends the visit once the transition is accepted", async () => {
    const { host: h } = host();
    h.open();
    const first = h.signal;
    const go = vi.fn(() => true);
    expect(await h.navigate(go)).toBe(true);
    expect(go).toHaveBeenCalledOnce();
    expect(first.aborted).toBe(true);
    expect(h.leaving).toBe(true);
  });

  it("is leaving while the transition runs, and a second navigation is refused at once", async () => {
    const { host: h } = host();
    h.open();
    let finish!: (value: boolean) => void;
    const pending = h.navigate(() => new Promise<boolean>((resolve) => (finish = resolve)));
    expect(h.leaving).toBe(true);
    expect(h.signal.aborted).toBe(false);
    expect(await h.navigate(() => true)).toBe(false);
    finish(true);
    expect(await pending).toBe(true);
    expect(h.signal.aborted).toBe(true);
  });

  it("a transition that throws gives the screen back: input works and it draws again", async () => {
    const { host: h, paint } = host();
    h.open();
    h.draw();
    await settle();
    paint.mockClear();
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(
      await h.navigate(() => {
        throw new Error("chunk failed");
      }),
    ).toBe(false);
    spy.mockRestore();
    expect(h.leaving).toBe(false);
    expect(h.signal.aborted).toBe(false);
    expect(paint).toHaveBeenCalledOnce();
    expect(h.route).toBeDefined();
    expect(routeOptions.blocked?.()).toBe(false);
    await settle();
    expect(routeSet).toHaveBeenCalled();
  });

  it("a transition that is ignored (answers false) or rejects also gives the screen back", async () => {
    const { host: h, paint } = host();
    h.open();
    expect(await h.navigate(() => false)).toBe(false);
    expect(h.leaving).toBe(false);
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await h.navigate(() => Promise.reject(new Error("no")))).toBe(false);
    spy.mockRestore();
    expect(h.leaving).toBe(false);
    expect(h.signal.aborted).toBe(false);
    expect(paint).toHaveBeenCalledTimes(2);
  });

  it("load: the latest request of a key wins, an older one is stale and its signal is aborted", async () => {
    const { host: h } = host();
    h.open();
    const resolvers: ((value: string) => void)[] = [];
    const signals: AbortSignal[] = [];
    const request = () =>
      h.load("run", (signal) => {
        signals.push(signal);
        return new Promise<string>((resolve) => resolvers.push(resolve));
      });
    const first = request();
    const second = request();
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
    resolvers[0]!("old");
    resolvers[1]!("new");
    expect(await first).toEqual({ status: "stale" });
    expect(await second).toEqual({ status: "ok", value: "new" });
  });

  it("load: different keys do not cancel each other, and a rejection of the latest is an error outcome", async () => {
    const { host: h } = host();
    h.open();
    const a = h.load("a", async () => 1);
    const b = h.load("b", async () => 2);
    expect(await a).toEqual({ status: "ok", value: 1 });
    expect(await b).toEqual({ status: "ok", value: 2 });
    const error = new Error("down");
    expect(await h.load("a", () => Promise.reject(error))).toEqual({ status: "error", error });
  });

  it("load: a request that returns after the visit ended is stale, and the visit ending aborts its signal", async () => {
    const { host: h, emit } = host();
    h.open();
    let signal!: AbortSignal;
    let finish!: (value: string) => void;
    const pending = h.load("run", (s) => {
      signal = s;
      return new Promise<string>((resolve) => (finish = resolve));
    });
    emit("shutdown");
    expect(signal.aborted).toBe(true);
    finish("late");
    expect(await pending).toEqual({ status: "stale" });
  });

  it("an older navigation that completes after its visit closed never touches the newer visit (accepted)", async () => {
    const { host: h, emit, count } = host();
    h.open();
    let finish!: (value: boolean) => void;
    const older = h.navigate(() => new Promise<boolean>((resolve) => (finish = resolve)));
    // The scene is left and reopened as visit B while A's hand-over is still pending.
    emit("shutdown");
    h.open();
    const visitB = h.signal;
    const resizeBefore = count("resize");
    finish(true);
    await older;
    expect(visitB.aborted).toBe(false);
    expect(h.leaving).toBe(false);
    expect(count("resize")).toBe(resizeBefore);
  });

  it("an older refused navigation does not clear the newer visit's own leaving state", async () => {
    const { host: h, emit } = host();
    h.open();
    let finishA!: (value: boolean) => void;
    const older = h.navigate(() => new Promise<boolean>((resolve) => (finishA = resolve)));
    emit("shutdown");
    h.open();
    // B has its own hand-over pending: B is leaving.
    let finishB!: (value: boolean) => void;
    const newer = h.navigate(() => new Promise<boolean>((resolve) => (finishB = resolve)));
    expect(h.leaving).toBe(true);
    finishA(false);
    await older;
    expect(h.leaving).toBe(true);
    finishB(true);
    expect(await newer).toBe(true);
    expect(h.signal.aborted).toBe(true);
  });

  it("load: nothing runs for a visit that already ended, and a stale scope cannot load, draw or navigate the reopened scene", async () => {
    const { host: h, emit, paint } = host();
    h.open();
    const scopeA = h.scope();
    h.leave();
    const run = vi.fn(async () => "x");
    expect(await h.load("k", run)).toEqual({ status: "stale" });
    expect(run).not.toHaveBeenCalled();
    emit("shutdown");
    h.open();
    paint.mockClear();
    expect(await scopeA.load("k", run)).toEqual({ status: "stale" });
    expect(run).not.toHaveBeenCalled();
    scopeA.draw();
    expect(paint).not.toHaveBeenCalled();
    const go = vi.fn(() => true);
    expect(await scopeA.navigate(go)).toBe(false);
    expect(go).not.toHaveBeenCalled();
    // The new visit still works through its own scope.
    expect(await h.scope().load("k", run)).toEqual({ status: "ok", value: "x" });
  });

  it("load: a request in flight when its visit ends is dropped even if the scene reopens before it returns", async () => {
    const { host: h, emit } = host();
    h.open();
    let finish!: (value: string) => void;
    const pending = h.load("k", () => new Promise<string>((resolve) => (finish = resolve)));
    emit("shutdown");
    h.open();
    finish("late");
    expect(await pending).toEqual({ status: "stale" });
  });
});
