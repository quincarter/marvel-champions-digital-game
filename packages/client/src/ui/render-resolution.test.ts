// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// The scale constants Phaser would give; the module only compares and assigns them.
vi.mock("phaser", () => ({
  default: {
    Scale: { RESIZE: 5, FIT: 3, NO_CENTER: 0, CENTER_BOTH: 1 },
    Structs: { Size: { NONE: 0, FIT: 2 } },
  },
}));

import { applyCouchMode, applyRenderSize, couchFactorInUse, setCouchFactorHandler } from "./render-resolution.js";
import type Phaser from "phaser";
import { FIT_SCALE_EVENT, fitScale } from "../dom/fit-box.js";

let observers: { observed: unknown[]; disconnected: boolean; fire: () => void }[] = [];

class FakeObserver {
  readonly state = { observed: [] as unknown[], disconnected: false, fire: () => this.callback() };
  constructor(private readonly callback: () => void) {
    observers.push(this.state);
  }
  observe(target: unknown): void {
    this.state.observed.push(target);
  }
  disconnect(): void {
    this.state.disconnected = true;
  }
}

function fakeGame(parentWidth: number, parentHeight: number) {
  const parent = { clientWidth: parentWidth, clientHeight: parentHeight, style: { background: "" } };
  const gameSize = { width: parentWidth, height: parentHeight };
  const scale = {
    parent,
    scaleMode: 5,
    autoCenter: 0,
    gameSize,
    parentSize: {},
    displaySize: { setAspectMode: vi.fn(), setParent: vi.fn() },
    setGameSize: vi.fn((width: number, height: number) => Object.assign(gameSize, { width, height })),
    refresh: vi.fn(),
    getParentBounds: vi.fn(() => true),
  };
  const canvas = { style: { marginLeft: "1px", marginTop: "1px", width: "9px", height: "9px" } };
  return { game: { scale, canvas } as unknown as Phaser.Game, scale, parent, canvas };
}

beforeEach(() => {
  observers = [];
  vi.stubGlobal("ResizeObserver", FakeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("couch mode in the scale manager", () => {
  test("it draws FIT at the window over the factor, follows resizes, and returns to RESIZE when off", () => {
    const { game, scale, parent, canvas } = fakeGame(1920, 1080);
    const changes: number[] = [];
    setCouchFactorHandler(() => changes.push(couchFactorInUse()));
    applyCouchMode(game, 2);
    expect(scale.scaleMode).toBe(3);
    expect(scale.setGameSize).toHaveBeenLastCalledWith(960, 540);
    expect(couchFactorInUse()).toBe(2);
    expect(observers).toHaveLength(1);
    expect(observers[0]!.observed).toEqual([parent]);

    // The window shrinks: the observer refits at the capped factor (1280 x 720 allows 1.44) and publishes it.
    parent.clientWidth = 1280;
    parent.clientHeight = 720;
    observers[0]!.fire();
    expect(scale.setGameSize).toHaveBeenLastCalledWith(889, 500);
    expect(couchFactorInUse()).toBeCloseTo(1.44);
    expect(changes.at(-1)).toBeCloseTo(1.44);

    applyCouchMode(game, 1);
    expect(scale.scaleMode).toBe(5);
    expect(canvas.style).toEqual({ marginLeft: "", marginTop: "", width: "", height: "" });
    expect(parent.style.background).toBe("");
    expect(observers[0]!.disconnected).toBe(true);
    expect(couchFactorInUse()).toBe(1);
  });

  test("on a fixed resolution it divides that", () => {
    const { game, scale } = fakeGame(3840, 2160);
    applyRenderSize(game, { width: 1920, height: 1080 });
    applyCouchMode(game, 2);
    expect(scale.setGameSize).toHaveBeenLastCalledWith(960, 540);
    applyRenderSize(game, null);
    applyCouchMode(game, 1);
    expect(scale.scaleMode).toBe(5);
  });
});

describe("the canvas's box on the document", () => {
  const root = document.documentElement;
  const NAMES = ["x", "y", "width", "height", "scale"] as const;
  /** The box pages are drawn over, in screen pixels, and the size they lay out at; null when nothing is marked. */
  const box = () => {
    if (!root.hasAttribute("data-fit")) return null;
    const [x, y, width, height, scale] = NAMES.map((n) => parseFloat(root.style.getPropertyValue(`--mc-fit-${n}`)));
    return { x, y, width, height, scale };
  };
  const unmarked = () => box() === null && NAMES.every((n) => root.style.getPropertyValue(`--mc-fit-${n}`) === "");

  test("couch mode: the whole window, following a resize, and cleared when it goes off", () => {
    const { game, parent } = fakeGame(1920, 1080);
    expect(unmarked()).toBe(true);
    applyCouchMode(game, 2);
    expect(box()).toEqual({ x: 0, y: 0, width: 960, height: 540, scale: 2 });
    parent.clientWidth = 1280;
    parent.clientHeight = 720;
    observers.at(-1)!.fire();
    expect(box()).toMatchObject({ x: 0, y: 0, width: 889, height: 500 });
    expect(box()!.scale).toBeCloseTo(1.44);
    applyCouchMode(game, 1);
    expect(unmarked()).toBe(true);
  });

  test("a resize under the cap that keeps the game's size still moves the factor", () => {
    const { game, scale, parent } = fakeGame(1536, 1152);
    applyCouchMode(game, 2.5);
    expect(couchFactorInUse()).toBe(2);
    parent.clientWidth = 1152;
    parent.clientHeight = 864;
    observers.at(-1)!.fire();
    expect(scale.gameSize).toEqual({ width: 768, height: 576 });
    expect(couchFactorInUse()).toBe(1.5);
    expect(box()!.scale).toBe(1.5);
    applyCouchMode(game, 1);
  });

  test("a fixed resolution of another shape: between the bars, moving with the window", () => {
    const { game, scale, parent } = fakeGame(1920, 1080);
    applyRenderSize(game, { width: 1024, height: 768 });
    expect(box()).toEqual({ x: 240, y: 0, width: 1024, height: 768, scale: 1080 / 768 });
    parent.clientWidth = 1024;
    parent.clientHeight = 1000;
    scale.refresh.mockClear();
    const moved = vi.fn();
    window.addEventListener(FIT_SCALE_EVENT, moved, { once: true });
    observers.at(-1)!.fire();
    expect(moved).toHaveBeenCalledOnce();
    expect(fitScale()).toBe(1);
    expect(scale.refresh).toHaveBeenCalled();
    expect(box()).toEqual({ x: 0, y: 116, width: 1024, height: 768, scale: 1 });
    applyRenderSize(game, null);
    expect(unmarked()).toBe(true);
    expect(observers.at(-1)!.disconnected).toBe(true);
  });

  test("couch mode over a resolution above the monitor's lays pages out at the game's size, never a phone's", () => {
    const { game } = fakeGame(1920, 1080);
    applyRenderSize(game, { width: 2560, height: 1440 });
    applyCouchMode(game, 2.5);
    expect(box()).toMatchObject({ width: 1024, height: 576, scale: 1.875 });
    applyCouchMode(game, 1);
    applyRenderSize(game, null);
  });
});
