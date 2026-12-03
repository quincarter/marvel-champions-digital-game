// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import type { ExtrasFlow } from "../../../scenes/extras/flow.js";
import { extrasFocusHandlers, extrasStopKey, extrasStopsOf, type ExtrasFocusHooks } from "./extras-route-focus.js";

function setup(running: string[] = []) {
  const flow = { back: vi.fn(), stepTab: vi.fn() };
  const list = document.createElement("div");
  Object.defineProperty(list, "clientHeight", { value: 400 });
  const scrollBy = vi.fn();
  list.scrollBy = scrollBy as never;
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    flow: flow as unknown as ExtrasFlow,
    scroller: () => list,
  } as unknown as ExtrasFocusHooks;
  return { handlers: extrasFocusHandlers(["back"], hooks), flow, scrollBy };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("extrasFocusHandlers", () => {
  it("B goes back and LB / RB step the tabs", () => {
    const s = setup();
    s.handlers.onCancel?.();
    s.handlers.onTab?.(1);
    s.handlers.onTab?.(-1);
    expect(s.flow.back).toHaveBeenCalledTimes(1);
    expect(s.flow.stepTab).toHaveBeenNthCalledWith(1, 1);
    expect(s.flow.stepTab).toHaveBeenNthCalledWith(2, -1);
  });

  it("Page Up / Down page the shelf by most of its height, and the right stick scrolls it", () => {
    const s = setup();
    s.handlers.onPage?.(1);
    s.handlers.onPage?.(-1);
    s.handlers.onScroll?.(0, 25, 16);
    expect(s.scrollBy).toHaveBeenNthCalledWith(1, { top: 360 });
    expect(s.scrollBy).toHaveBeenNthCalledWith(2, { top: -360 });
    expect(s.scrollBy).toHaveBeenNthCalledWith(3, { top: 25 });
  });

  it("holds the page while the viewer or another overlay is up over it", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    // A pop-up of the top row holds only the pad: its B closes it, not the page.
    expect(setup().handlers.padHeld?.()).toBe(false);
    expect(setup([SCENES.reportIssue]).handlers.padHeld?.()).toBe(true);
    expect(setup([SCENES.reportIssue]).handlers.blocked?.()).toBe(false);
    expect(setup([SCENES.extrasViewer]).handlers.blocked?.()).toBe(true);
    expect(setup([SCENES.syncConflict]).handlers.blocked?.()).toBe(true);
  });
});

describe("extrasStopsOf", () => {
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

  it("walks Back, the doors, the tabs in the rail's order, the player, then the tiles", () => {
    const { order } = extrasStopsOf(
      page([
        "tile:music:a",
        "shuffle",
        "tab:music",
        "credits",
        "volume-up",
        "tab:stories",
        "back",
        "trophies",
        "next",
        "pause",
      ]),
    );
    expect(order).toEqual([
      "back",
      "trophies",
      "credits",
      "tab:stories",
      "tab:music",
      "player:shuffle",
      "player:volume-up",
      "player:next",
      "player:pause",
      "tile:music:a",
    ]);
  });

  it("puts the Mod settings tab's stops (mod:) after the tiles", () => {
    const { order } = extrasStopsOf(page(["mod:p:hard", "tile:music:a", "tab:mods", "back", "mod:p:mode"]));
    expect(order).toEqual(["back", "tab:mods", "tile:music:a", "mod:p:hard", "mod:p:mode"]);
  });

  it("names the player's controls and the slider's steps as the player's, and leaves the rest as they are", () => {
    expect(extrasStopKey("volume-down")).toBe("player:volume-down");
    expect(extrasStopKey("shuffle")).toBe("player:shuffle");
    expect(extrasStopKey("tile:next")).toBe("tile:next");
    expect(extrasStopKey("back")).toBe("back");
  });
});
