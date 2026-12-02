// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import type { HowToPlayFlow } from "../../../scenes/how-to-play/flow.js";
import type { HowToPlayModules } from "../../../view/how-to-play-model.js";
import { howToPlayFocusHandlers, howToPlayStopsOf, type HowToPlayFocusHooks } from "./how-to-play-route-focus.js";

function setup(running: string[] = []) {
  const flow = { leave: vi.fn() };
  const body = document.createElement("div");
  const scrollBy = vi.fn();
  body.scrollBy = scrollBy as never;
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    flow: flow as unknown as HowToPlayFlow,
    scroller: () => body,
    height: () => 600,
  } as unknown as HowToPlayFocusHooks;
  return { handlers: howToPlayFocusHandlers(["close"], hooks), flow, scrollBy };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("howToPlayFocusHandlers", () => {
  it("B leaves; Start presses Continue learning", () => {
    const s = setup();
    s.handlers.onCancel?.();
    expect(s.flow.leave).toHaveBeenCalledTimes(1);
    expect(s.handlers.primary?.()).toBe("continue-learning");
  });

  it("the right stick scrolls the body by its push; PageUp / PageDown by most of a screen", () => {
    const s = setup();
    s.handlers.onScroll?.(0, 40, 16);
    expect(s.scrollBy).toHaveBeenLastCalledWith({ top: 40 });
    s.handlers.onPage?.(-1);
    expect(s.scrollBy).toHaveBeenLastCalledWith({ top: -420 });
  });

  it("holds the page while the Rules reference, or another overlay, is up over it", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    // A pop-up of the top row holds only the pad: its B closes it, not the page.
    expect(setup().handlers.padHeld?.()).toBe(false);
    expect(setup([SCENES.reportIssue]).handlers.padHeld?.()).toBe(true);
    expect(setup([SCENES.reportIssue]).handlers.blocked?.()).toBe(false);
    expect(setup([SCENES.rules]).handlers.blocked?.()).toBe(true);
    expect(setup([SCENES.syncConflict]).handlers.blocked?.()).toBe(true);
  });
});

describe("howToPlayStopsOf", () => {
  const page = (keys: string[]): HTMLElement => {
    const root = document.createElement("div");
    for (const key of keys) {
      const stop = document.createElement("button");
      stop.dataset.stop = key;
      root.append(stop);
    }
    document.body.append(root);
    return root;
  };
  const modules = {
    lessons: [{ id: "how-to-win" }, { id: "your-turn" }],
    aspects: [{ aspect: "aggression" }],
    boxes: [{ id: "cycle6" }],
  } as unknown as HowToPlayModules;

  it("reads every stop and walks them in the old route's order", () => {
    const { stops, order } = howToPlayStopsOf(
      page(["continue-learning", "lesson:your-turn", "close", "box:cycle6", "reference", "aspect:aggression"]),
      modules,
    );
    expect(stops.map((stop) => stop.id).sort()).toEqual(
      ["aspect:aggression", "box:cycle6", "close", "continue-learning", "lesson:your-turn", "reference"].sort(),
    );
    expect(order.slice(0, 3)).toEqual(["close", "lesson:how-to-win", "lesson:your-turn"]);
    expect(order.at(-1)).toBe("continue-learning");
    expect(order.indexOf("aspect:aggression")).toBeLessThan(order.indexOf("reference"));
    expect(order.indexOf("reference")).toBeLessThan(order.indexOf("box:cycle6"));
  });
});
