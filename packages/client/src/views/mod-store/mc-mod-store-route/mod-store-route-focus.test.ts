// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModStoreFlow } from "../../../scenes/mod-store/flow.js";
import { SCENES } from "../../../scenes/keys.js";
import {
  modStoreFocusHandlers,
  modStoreStopsOf,
  modStoreViewOf,
  type ModStoreFocusHooks,
} from "./mod-store-route-focus.js";

function setup(running: string[] = []) {
  const flow = { cancel: vi.fn(), showNotice: vi.fn(), stepTab: vi.fn() };
  const scroll = vi.fn();
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    flow: flow as unknown as ModStoreFlow,
    scroll,
    height: () => 600,
  } as unknown as ModStoreFocusHooks;
  return { handlers: modStoreFocusHandlers(["back"], hooks), flow, scroll };
}

afterEach(() => document.body.replaceChildren());

describe("modStoreFocusHandlers", () => {
  it("B, X and the shoulder buttons go to the flow", () => {
    const s = setup();
    s.handlers.onCancel?.();
    s.handlers.onToggle?.();
    s.handlers.onTab?.(1);
    s.handlers.onTab?.(-1);
    expect(s.flow.cancel).toHaveBeenCalledTimes(1);
    expect(s.flow.showNotice).toHaveBeenCalledTimes(1);
    expect(s.flow.stepTab).toHaveBeenNthCalledWith(1, 1);
    expect(s.flow.stepTab).toHaveBeenNthCalledWith(2, -1);
  });

  it("a page moves half the screen (at least 80 pixels) and the right stick scrolls as pushed", () => {
    const s = setup();
    s.handlers.onPage?.(1);
    s.handlers.onPage?.(-1);
    s.handlers.onScroll?.(0, 40, 16);
    expect(s.scroll).toHaveBeenNthCalledWith(1, 300);
    expect(s.scroll).toHaveBeenNthCalledWith(2, -300);
    expect(s.scroll).toHaveBeenNthCalledWith(3, 40);
    const short = modStoreFocusHandlers([], {
      host: { runningKeys: () => [], getScene: () => null },
      flow: {} as never,
      scroll: s.scroll,
      height: () => 100,
    } as unknown as ModStoreFocusHooks);
    short.onPage?.(1);
    expect(s.scroll).toHaveBeenLastCalledWith(80);
  });

  it("states the route's order, and holds the page while an overlay is up over it", () => {
    expect(setup().handlers.order).toEqual(["back"]);
    expect(setup().handlers.blocked?.()).toBe(false);
    // A pop-up of the top row holds only the pad: its B closes it, not the page.
    expect(setup().handlers.padHeld?.()).toBe(false);
    expect(setup([SCENES.reportIssue]).handlers.padHeld?.()).toBe(true);
    expect(setup([SCENES.reportIssue]).handlers.blocked?.()).toBe(false);
    expect(setup([SCENES.inspect]).handlers.blocked?.()).toBe(true);
    expect(setup([SCENES.syncConflict]).handlers.blocked?.()).toBe(true);
  });
});

describe("modStoreStopsOf", () => {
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

  it("walks the page's stops in document order on the list", () => {
    const { order } = modStoreStopsOf(page(["back", "about", "tab:all", "search", "tile:a"]), "browse");
    expect(order).toEqual(["back", "about", "tab:all", "search", "tile:a"]);
  });

  it("puts a pack page's buttons before its cards", () => {
    const { order } = modStoreStopsOf(page(["back", "about", "card:a", "action:install", "card:b"]), "pack");
    expect(order).toEqual(["back", "about", "action:install", "card:a", "card:b"]);
  });

  it("offers only Got it, then Report, under the heads-up", () => {
    const { order } = modStoreStopsOf(page(["back", "report", "tile:a", "close"]), "notice");
    expect(order).toEqual(["close", "report"]);
  });

  it("names the view from what is open, the heads-up first", () => {
    expect(modStoreViewOf(true, true)).toBe("notice");
    expect(modStoreViewOf(true, true, true)).toBe("notice");
    expect(modStoreViewOf(false, true, true)).toBe("settings");
    expect(modStoreViewOf(false, false, true)).toBe("settings");
    expect(modStoreViewOf(false, true)).toBe("pack");
    expect(modStoreViewOf(false, false)).toBe("browse");
  });
});
