// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

// The overlay base is driven here without Phaser's runtime: its collaborators are stubs, and its render lifecycle
// (`SceneRender`) is the real one.
vi.mock("phaser", () => {
  class Scene {}
  return { default: { Scene, Scenes: { Events: { SHUTDOWN: "shutdown" } } } };
});
vi.mock("../focus-route.js", () => ({
  FocusRoute: class {
    set = vi.fn();
    focusKey = vi.fn();
  },
}));
vi.mock("../text-field-escape.js", () => ({ bindTextFieldEscape: vi.fn() }));
vi.mock("../../dom/activation-gate.js", () => ({
  ActivationGate: class {
    take = () => true;
    destroy = vi.fn();
  },
}));
vi.mock("../../dom/control-glyphs.js", () => ({ ControlGlyphs: class {} }));
vi.mock("../../dom/dom-ring.js", () => ({ domFocusRing: {} }));
vi.mock("../../dom/dom-region.js", () => ({ renderNow: vi.fn(), sceneInputCovered: () => false }));
vi.mock("../../dom/element-region.js", () => ({
  mountElement: () => ({
    element: document.createElement("div"),
    region: { setRect: vi.fn(), rectOf: () => null },
  }),
}));
vi.mock("../../dom/element-stops.js", () => ({
  bindStopFocus: () => () => undefined,
  collectStops: () => [],
  focusStopsOf: () => new Map(),
}));
vi.mock("../../ui/tap.js", () => ({ onTap: vi.fn() }));
vi.mock("./overlay-close.js", () => ({
  OverlayClose: class {
    closing = false;
    reset = vi.fn();
    close = vi.fn();
  },
}));
vi.mock("./overlay-focus.js", () => ({
  focusableByRoute: () => false,
  takeFirstFocus: (_owns: () => boolean, pick: () => unknown) => {
    pick();
    return true;
  },
}));
vi.mock("./overlay-route.js", () => ({ overlayRouteOptions: () => ({}) }));
vi.mock("./overlay-slide.js", () => ({ OverlaySlide: class {} }));
vi.mock("./silenced-input.js", () => ({
  inputLocked: () => false,
  releaseInput: vi.fn(),
  silenceInput: () => [],
}));

import { OverlayScene } from "./overlay-scene.js";

const flush = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await new Promise<void>((resolve) => setTimeout(resolve, 0));
};

class TestOverlay extends OverlayScene<"div"> {
  readonly shutdown: Array<() => void> = [];
  constructor() {
    super();
    Object.assign(this, {
      input: { enabled: true, keyboard: { enabled: true } },
      events: { once: (_event: string, listener: () => void) => this.shutdown.push(listener) },
      scale: { gameSize: { width: 800, height: 600 }, on: vi.fn(), off: vi.fn() },
      sys: { settings: { key: "test-overlay" }, isActive: () => true },
    });
  }
  open(): void {
    this.openOverlay({ tag: "div", redraw: () => undefined, shield: false, glyphs: false });
  }
  draw(options: Parameters<OverlayScene<"div">["present"]>[1] = {}): void {
    this.present(() => undefined, options);
  }
  stop(): void {
    for (const listener of this.shutdown.splice(0)) listener();
  }
}

afterEach(() => vi.restoreAllMocks());

describe("OverlayScene draws through SceneRender", () => {
  it("lets a later draw overtake an earlier one: only the latest reaches before, the route and then", async () => {
    const scene = new TestOverlay();
    scene.open();
    const first = vi.fn();
    const second = vi.fn();
    scene.draw({ before: first });
    scene.draw({ before: second, then: second });
    await flush();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(2);
  });

  it("runs nothing for a draw still pending when the scene shuts down, and again after a restart", async () => {
    const scene = new TestOverlay();
    scene.open();
    const pending = vi.fn();
    scene.draw({ before: pending });
    scene.stop();
    await flush();
    expect(pending).not.toHaveBeenCalled();
    scene.open();
    const fresh = vi.fn();
    scene.draw({ before: fresh });
    await flush();
    expect(fresh).toHaveBeenCalledTimes(1);
    expect(pending).not.toHaveBeenCalled();
  });

  it("reports a throwing before, then or focus callback and keeps drawing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const scene = new TestOverlay();
    scene.open();
    scene.draw({
      before: () => {
        throw new Error("before");
      },
    });
    await flush();
    scene.draw({
      then: () => {
        throw new Error("then");
      },
    });
    await flush();
    expect(error).toHaveBeenCalledTimes(2);
    expect(error.mock.calls.map((call) => call[0])).toEqual(["overlay wiring:", "overlay wiring:"]);
    const after = vi.fn();
    scene.draw({ then: after });
    await flush();
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
  });
});
