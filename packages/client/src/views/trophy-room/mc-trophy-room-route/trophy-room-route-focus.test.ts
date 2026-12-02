// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import { SCENES } from "../../../scenes/keys.js";
import type { TrophyRoomFlow } from "../../../scenes/trophy-room/flow.js";
import type { TrophyRow } from "../../../view/trophy-room-model.js";
import {
  revealTrophyStop,
  trophyRoomFocusHandlers,
  trophyRoomStopsOf,
  trophyRouteStops,
  type TrophyRoomFocusHooks,
} from "./trophy-room-route-focus.js";

function setup(running: string[] = [], sheetOpen = false) {
  const flow = {
    sheetOpen,
    cancel: vi.fn(),
    pageFocus: vi.fn(),
    jumpFamily: vi.fn(),
    homeEnd: vi.fn(),
    focusChanged: vi.fn(),
    inspect: vi.fn(() => true),
    expand: vi.fn(),
    openStats: vi.fn(),
  };
  const list = document.createElement("div");
  Object.defineProperty(list, "clientHeight", { value: 420 });
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    flow: flow as unknown as TrophyRoomFlow,
    scroller: () => list,
  } as unknown as TrophyRoomFocusHooks;
  return { handlers: trophyRoomFocusHandlers(["back"], hooks), flow, list };
}

vi.mock("../../../dom/scroll-region.controller.js", () => ({ scrollRegionBy: vi.fn() }));

afterEach(() => {
  document.body.replaceChildren();
  vi.mocked(scrollRegionBy).mockClear();
});

describe("trophyRoomFocusHandlers", () => {
  it("B, the tabs, paging, Home / End, Y, R3 and X go to the flow", () => {
    const s = setup();
    s.handlers.onCancel?.();
    s.handlers.onTab?.(1);
    s.handlers.onPage?.(-1);
    s.handlers.onHomeEnd?.("end");
    expect(s.handlers.onInspect?.()).toBe(true);
    s.handlers.onExpand?.();
    s.handlers.onToggle?.();
    s.handlers.onFocusChange?.("row:a");
    expect(s.flow.cancel).toHaveBeenCalledTimes(1);
    expect(s.flow.jumpFamily).toHaveBeenCalledWith(1);
    expect(s.flow.pageFocus).toHaveBeenCalledWith(-1, 420);
    expect(s.flow.homeEnd).toHaveBeenCalledWith("end");
    expect(s.flow.expand).toHaveBeenCalledTimes(1);
    expect(s.flow.openStats).toHaveBeenCalledTimes(1);
    expect(s.flow.focusChanged).toHaveBeenCalledWith("row:a");
  });

  it("the right stick scrolls the list, but not under a sheet", () => {
    const open = setup([], false);
    open.handlers.onScroll?.(0, 40, 16);
    expect(scrollRegionBy).toHaveBeenCalledWith(open.list, { top: 40 });
    vi.mocked(scrollRegionBy).mockClear();
    const sheet = setup([], true);
    sheet.handlers.onScroll?.(0, 40, 16);
    expect(scrollRegionBy).not.toHaveBeenCalled();
  });

  it("holds the page while an overlay is up over it", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    expect(setup([SCENES.syncConflict]).handlers.blocked?.()).toBe(true);
  });

  it("a pop-up of the top row holds the pad (its B closes it only), and leaves the page its keys", () => {
    expect(setup().handlers.padHeld?.()).toBe(false);
    for (const key of [SCENES.reportIssue, SCENES.languagePopup]) {
      const s = setup([key]);
      expect(s.handlers.padHeld?.(), key).toBe(true);
      expect(s.handlers.blocked?.(), key).toBe(false);
    }
  });
});

describe("trophyRoomStopsOf", () => {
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
  const rows = [{ kind: "section", id: "wins" }] as unknown as TrophyRow[];

  it("walks the bar, the filters and the headings in the route's order", () => {
    const { order } = trophyRoomStopsOf(
      page(["sec:wins", "expand-all", "back", "stats", "filters-toggle"]),
      rows,
      false,
      false,
    );
    expect(order).toEqual(["back", "stats", "filters-toggle", "expand-all", "sec:wins"]);
  });

  it("with a sheet up, only its Close is on the route", () => {
    const { order } = trophyRoomStopsOf(page(["back", "sec:wins", "close"]), rows, false, true);
    expect(order).toEqual(["close"]);
  });

  it("the dev hooks report the route's stops in its order: only Close while a sheet is up", () => {
    const open = trophyRoomStopsOf(page(["back", "sec:wins", "close"]), rows, false, true);
    expect(trophyRouteStops(open).map((stop) => stop.id)).toEqual(["close"]);
    const list = trophyRoomStopsOf(page(["sec:wins", "back", "stats"]), rows, false, false);
    expect(trophyRouteStops(list).map((stop) => stop.id)).toEqual(["back", "stats", "sec:wins"]);
  });

  it("a reveal goes through the stop's own ensureVisible (its scroll region remembers the place)", () => {
    const ensureVisible = vi.fn();
    const element = document.createElement("button");
    revealTrophyStop(
      { stops: [{ id: "row:a", element, activate: () => undefined, ensureVisible }], order: [] },
      "row:a",
    );
    expect(ensureVisible).toHaveBeenCalledTimes(1);
  });
});
