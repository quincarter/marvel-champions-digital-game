// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { ScenarioFocus } from "../../../scenes/scenario-select/focus.js";
import type { PadFilters } from "../../../scenes/pad-filters.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { scenarioFocusHandlers, scenarioStopsOf } from "./scenario-route-focus.js";

vi.mock("../../../router/app-router.js", () => ({ appRouter: () => ({ current: { scene: "ScenarioSelect" } }) }));

function host(running: readonly string[] = []): ScreenHost {
  return {
    key: "ScenarioSelect",
    alive: () => true,
    isActive: (key) => running.includes(key),
    getScene: () => null,
    runningKeys: () => running,
    launch: vi.fn(),
    stopOwn: vi.fn(),
    leave: vi.fn(),
    holdInput: vi.fn(),
    onEnd: vi.fn(),
    onceGame: vi.fn(() => () => undefined),
  };
}

function focusOf(focused: string | null = null, folded = false) {
  const target = { focused, focusKey: vi.fn((key: string) => (target.focused = key)) };
  const pad = { padMode: true, toggle: vi.fn(), open: vi.fn() } as unknown as PadFilters;
  const changed = vi.fn();
  const focus = new ScenarioFocus({
    target,
    padFilters: () => pad,
    chipsFolded: () => folded,
    changed,
    afterDraw: () => Promise.resolve(true),
    roster: () => null,
    rowOfKey: () => new Map([["scenario:a", { shelfId: "core" }]]),
    hasStop: () => true,
  });
  focus.setOrder(["back", "scenario-search", "scenario-chip:product:core", "random-box", "scenario:a", "next"]);
  return { focus, target, pad, changed };
}

function handlers(focused: string | null, extra: { drilled?: string | null; running?: readonly string[] } = {}) {
  const { focus, target } = focusOf(focused);
  const back = vi.fn();
  const drillOut = vi.fn();
  const inspectFocused = vi.fn();
  const h = scenarioFocusHandlers(["scenario:a", "next"], {
    host: host(extra.running),
    focus,
    padMode: () => true,
    focused: () => target.focused,
    canContinue: () => true,
    drilledPack: () => extra.drilled ?? null,
    drillOut,
    back,
    inspectFocused,
    scroller: () => null,
  });
  return { h, back, drillOut, inspectFocused, target };
}

describe("Choose a scenario's page focus", () => {
  it("B from the list returns to the filters; from the filters in an open box it backs out of it; else it leaves", () => {
    const fromList = handlers("scenario:a");
    fromList.h.onCancel!();
    expect(fromList.target.focusKey).toHaveBeenCalledWith("scenario-chip:product:core");
    expect(fromList.back).not.toHaveBeenCalled();
    const drilled = handlers("scenario-search", { drilled: "core" });
    drilled.h.onCancel!();
    expect(drilled.drillOut).toHaveBeenCalled();
    const top = handlers("scenario-search");
    top.h.onCancel!();
    expect(top.back).toHaveBeenCalled();
  });

  it("Start is Choose heroes, View inspects the focused villain on a pad, and an overlay holds the page", () => {
    const { h, inspectFocused } = handlers("scenario:a");
    expect(h.primary!()).toBe("next");
    h.onView!();
    expect(inspectFocused).toHaveBeenCalled();
    expect(h.blocked!()).toBe(false);
    expect(handlers("scenario:a", { running: ["SyncConflict"] }).h.blocked!()).toBe(true);
  });

  it("Y on a pad folds or opens the chips, and focus lands on the filters once the redraw has settled", async () => {
    const { focus, target, pad, changed } = focusOf("scenario:a", true);
    focus.toggleFilters();
    expect(pad.toggle).toHaveBeenCalled();
    expect(changed).toHaveBeenCalled();
    await Promise.resolve();
    await Promise.resolve();
    expect(target.focusKey).toHaveBeenCalledWith("scenario-chip:product:core");
  });

  it("reads only the stops a phone's open stages sheet leaves uncovered, and wraps Y for the fold", () => {
    const page = document.createElement("div");
    page.innerHTML = `<button data-stop="back">Back</button><div data-covered><button data-stop="scenario:a">A</button></div>`;
    document.body.append(page);
    const toggle = vi.fn();
    const { stops } = scenarioStopsOf(page, {
      padMode: () => true,
      focus: { toggleFilters: toggle, jump: vi.fn() } as unknown as ScenarioFocus,
    });
    expect(stops.map((stop) => stop.id)).toEqual(["back"]);
    stops[0]!.inspect!();
    expect(toggle).toHaveBeenCalled();
    page.remove();
  });
});
