// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import { SCENES } from "../../../scenes/keys.js";
import type { PlayerStatsFlow } from "../../../scenes/player-stats/flow.js";
import {
  playerStatsFocusHandlers,
  playerStatsStopsOf,
  statsKeyOf,
  type PlayerStatsFocusHooks,
  type StatsRoutePage,
} from "./player-stats-route-focus.js";

vi.mock("../../../dom/scroll-region.controller.js", () => ({ scrollRegionBy: vi.fn() }));

afterEach(() => {
  document.body.replaceChildren();
  vi.mocked(scrollRegionBy).mockClear();
});

function pageOf(keys: string[], grid: StatsRoutePage["grid"] = null): StatsRoutePage {
  const root = document.createElement("div");
  for (const key of keys) {
    const stop = document.createElement("button");
    stop.dataset.stop = key;
    root.append(stop);
  }
  document.body.append(root);
  return Object.assign(root, { grid, list: null }) as unknown as StatsRoutePage;
}

function setup(running: string[] = [], page: StatsRoutePage | null = null) {
  const flow = {
    back: vi.fn(),
    stepTab: vi.fn(),
    trigger: vi.fn(),
    pageFocus: vi.fn(),
    focusEdge: vi.fn(),
    focusFilters: vi.fn(),
    toggleSource: vi.fn(),
  };
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    flow: flow as unknown as PlayerStatsFlow,
    page: () => page,
  } as unknown as PlayerStatsFocusHooks;
  return { handlers: playerStatsFocusHandlers(["back"], hooks), flow };
}

describe("playerStatsFocusHandlers", () => {
  it("B, the tabs, the triggers, paging, Home / End, X and View go to the flow", () => {
    const s = setup();
    s.handlers.onCancel?.();
    s.handlers.onTab?.(1);
    s.handlers.onTrigger?.("lt");
    s.handlers.onPage?.(-1);
    s.handlers.onHomeEnd?.("end");
    s.handlers.onToggle?.();
    s.handlers.onView?.();
    expect(s.flow.back).toHaveBeenCalledTimes(1);
    expect(s.flow.stepTab).toHaveBeenCalledWith(1);
    expect(s.flow.trigger).toHaveBeenCalledWith("lt");
    expect(s.flow.pageFocus).toHaveBeenCalledWith(-1);
    expect(s.flow.focusEdge).toHaveBeenCalledWith("end");
    expect(s.flow.focusFilters).toHaveBeenCalledTimes(1);
    expect(s.flow.toggleSource).toHaveBeenCalledTimes(1);
  });

  it("the right stick pans the grid and scrolls the list", () => {
    const scrollBy = vi.fn();
    const column = document.createElement("div");
    const page = Object.assign(document.createElement("div"), {
      grid: { scroller: { scrollBy } },
      list: { scroller: column },
    }) as unknown as StatsRoutePage;
    setup([], page).handlers.onScroll?.(3, 40, 16);
    expect(scrollBy).toHaveBeenCalledWith({ left: 3, top: 40 });
    expect(scrollRegionBy).toHaveBeenCalledWith(column, { top: 40 });
  });

  it("an arrow reaches across the screen only while the Matchups grid is up", () => {
    expect(setup().handlers.reachAcross).toBe(false);
    const grid = document.createElement("div") as unknown as StatsRoutePage["grid"];
    expect(setup([], pageOf([], grid)).handlers.reachAcross).toBe(true);
  });

  it("holds the page while an overlay is up over it (Inspect)", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    // A pop-up of the top row holds only the pad: its B closes it, not the page.
    expect(setup().handlers.padHeld?.()).toBe(false);
    expect(setup([SCENES.reportIssue]).handlers.padHeld?.()).toBe(true);
    expect(setup([SCENES.reportIssue]).handlers.blocked?.()).toBe(false);
    expect(setup([SCENES.inspect]).handlers.blocked?.()).toBe(true);
  });
});

describe("playerStatsStopsOf", () => {
  it("walks the page's stops in its reading order", () => {
    const { order } = playerStatsStopsOf(pageOf(["back", "source:you", "tab:overview", "tile:record"]));
    expect(order).toEqual(["back", "source:you", "tab:overview", "tile:record"]);
  });

  it("makes the Matchups grid one stop whose arrows walk its cells, framed on the cursor's cell", () => {
    const cell = document.createElement("div");
    const step = vi.fn(() => true);
    const reveal = vi.fn();
    const grid = Object.assign(document.createElement("div"), {
      cursorCell: cell,
      scroller: null,
      step,
      reveal,
    }) as unknown as StatsRoutePage["grid"];
    const { stops } = playerStatsStopsOf(pageOf(["grid:counts", "grid:cell"], grid));
    const stop = stops.find((s) => s.id === "grid:cell")!;
    expect(stop.steer?.("left")).toBe(true);
    expect(step).toHaveBeenCalledWith("left");
    stop.ensureVisible?.();
    expect(reveal).toHaveBeenCalledTimes(1);
    expect(stop.box).toBeTypeOf("function");
  });
});

describe("statsKeyOf", () => {
  const key = (code: string, more: Partial<KeyboardEvent> = {}) =>
    ({ code, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...more }) as KeyboardEvent;

  it("Shift+B (Shift+N right-handed) flips You / Everyone", () => {
    expect(statsKeyOf(key("KeyB", { shiftKey: true }), "left")).toBe("source");
    expect(statsKeyOf(key("KeyN", { shiftKey: true }), "right")).toBe("source");
  });

  it("the Peek key (R, P right-handed) steps back a tab, as the zone key it is", () => {
    expect(statsKeyOf(key("KeyR"), "left")).toBe("tab-previous");
    expect(statsKeyOf(key("KeyP"), "right")).toBe("tab-previous");
  });

  it("leaves every other key, a held key and a chord to the focus service", () => {
    expect(statsKeyOf(key("ArrowDown"), "left")).toBeNull();
    expect(statsKeyOf(key("KeyF"), "left")).toBeNull();
    expect(statsKeyOf(key("KeyR", { repeat: true }), "left")).toBeNull();
    expect(statsKeyOf(key("KeyR", { ctrlKey: true }), "left")).toBeNull();
  });
});
