// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import type { PastGamesFlow } from "../../../scenes/past-games/flow.js";
import { SCENES } from "../../../scenes/keys.js";
import { pastGamesFocusHandlers, pastGamesStopsOf, type PastGamesFocusHooks } from "./past-games-route-focus.js";

vi.mock("../../../dom/scroll-region.controller.js", () => ({ scrollRegionBy: vi.fn() }));

function setup(running: string[] = [], scroller: HTMLElement | null = null) {
  const flow = {
    cancel: vi.fn(),
    stepFilter: vi.fn(),
    pageScroll: vi.fn(),
    homeEnd: vi.fn(),
    focusChanged: vi.fn(),
    activeScroller: vi.fn(() => scroller),
  };
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    flow: flow as unknown as PastGamesFlow,
  } as unknown as PastGamesFocusHooks;
  return { handlers: pastGamesFocusHandlers(["back"], hooks), flow };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.mocked(scrollRegionBy).mockClear();
});

describe("pastGamesFocusHandlers", () => {
  it("B, LB / RB, paging, Home / End and the focus follow go to the flow", () => {
    const s = setup();
    s.handlers.onCancel?.();
    s.handlers.onTab?.(-1);
    s.handlers.onPage?.(1);
    s.handlers.onHomeEnd?.("home");
    s.handlers.onFocusChange?.("game:a");
    expect(s.flow.cancel).toHaveBeenCalledTimes(1);
    expect(s.flow.stepFilter).toHaveBeenCalledWith(-1);
    expect(s.flow.pageScroll).toHaveBeenCalledWith(1);
    expect(s.flow.homeEnd).toHaveBeenCalledWith("home");
    expect(s.flow.focusChanged).toHaveBeenCalledWith("game:a");
  });

  it("the right stick scrolls whichever scroller the flow says is active, and nothing when there is none", () => {
    const list = document.createElement("div");
    setup([], list).handlers.onScroll?.(0, 40, 16);
    expect(scrollRegionBy).toHaveBeenCalledWith(list, { top: 40 });
    vi.mocked(scrollRegionBy).mockClear();
    setup([], null).handlers.onScroll?.(0, 40, 16);
    expect(scrollRegionBy).not.toHaveBeenCalled();
  });

  it("holds the page while an overlay is up over it", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    // A pop-up of the top row holds only the pad: its B closes it, not the page.
    expect(setup().handlers.padHeld?.()).toBe(false);
    expect(setup([SCENES.reportIssue]).handlers.padHeld?.()).toBe(true);
    expect(setup([SCENES.reportIssue]).handlers.blocked?.()).toBe(false);
    expect(setup([SCENES.syncConflict]).handlers.blocked?.()).toBe(true);
  });
});

describe("pastGamesStopsOf", () => {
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

  it("walks Back, the tabs, the buttons, the search, the rows and the actions in the route's order", () => {
    const { order } = pastGamesStopsOf(
      page(["action:watch", "game:b", "search", "game:a", "back", "filter:won", "export-tracker", "open-file"]),
      ["a", "b"],
      false,
    );
    expect(order).toEqual([
      "back",
      "filter:won",
      "open-file",
      "export-tracker",
      "search",
      "game:a",
      "game:b",
      "action:watch",
    ]);
  });

  it("under the removal sheet, only the sheet's own stops are on the route, in the order it draws them", () => {
    const { order } = pastGamesStopsOf(
      page(["back", "export-tracker", "remove:platform:windows", "remove:from", "remove:cancel", "remove:confirm"]),
      ["a"],
      false,
      true,
    );
    expect(order).toEqual(["remove:platform:windows", "remove:from", "remove:cancel", "remove:confirm"]);
  });

  it("under a phone's popup, only its Close and actions are on the route", () => {
    const { order } = pastGamesStopsOf(page(["back", "game:a", "close", "action:watch"]), ["a"], true);
    expect(order).toEqual(["close", "action:watch", "action:share", "action:export", "action:log", "action:remove"]);
  });
});
