// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ScreenHost } from "../../../services/screen-host.js";
import { seatsFocusHandlers, seatsStopsOf } from "./seats-route-focus.js";

vi.mock("../../../router/app-router.js", () => ({ appRouter: () => ({ current: { scene: "Seats" } }) }));

afterEach(() => document.body.replaceChildren());

const host = (running: readonly string[] = []): ScreenHost => ({
  key: "Seats",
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
});

function handlersOf(focused: string | null, padMode = true, running: readonly string[] = []) {
  const hooks = {
    host: host(running),
    padMode: () => padMode,
    focused: () => focused,
    hasStop: (key: string) => key === "play",
    cancel: vi.fn(),
    pageRow: vi.fn(),
    stepSeat: vi.fn(),
    clearSeat: vi.fn(),
    inspectHero: vi.fn(),
    toggleFilters: vi.fn(),
    focusChanged: vi.fn(),
    scroller: () => null,
  };
  return { h: seatsFocusHandlers(["hero:a", "play"], hooks), hooks };
}

describe("Take your seats' page focus", () => {
  it("Start plays, LB / RB step the seat, X clears it, LT / RT page the row, B is the screen's cancel", () => {
    const { h, hooks } = handlersOf("hero:a");
    expect(h.primary!()).toBe("play");
    h.onTab!(1);
    expect(hooks.stepSeat).toHaveBeenCalledWith(1);
    h.onToggle!();
    expect(hooks.clearSeat).toHaveBeenCalledWith("hero:a");
    h.onTrigger!("lt");
    expect(hooks.pageRow).toHaveBeenCalledWith(-1);
    h.onCancel!();
    expect(hooks.cancel).toHaveBeenCalled();
  });

  it("View inspects the focused hero on a pad only, and an overlay holds the page", () => {
    const pad = handlersOf("hero-rec:a");
    pad.h.onView!();
    expect(pad.hooks.inspectHero).toHaveBeenCalledWith("hero-rec:a");
    const mouse = handlersOf("hero:a", false);
    mouse.h.onView!();
    expect(mouse.hooks.inspectHero).not.toHaveBeenCalled();
    expect(handlersOf("hero:a", true, ["SyncConflict"]).h.blocked!()).toBe(true);
  });

  it("Y is the filters' fold on a pad, else a hero tile's Inspect, else the jump between the areas", () => {
    const page = document.createElement("div");
    page.innerHTML = `<button data-stop="hero:a">A</button><button data-stop="preconstructed">P</button>`;
    document.body.append(page);
    let padMode = true;
    const hooks = { padMode: () => padMode, toggleFilters: vi.fn(), jump: vi.fn(), inspectHero: vi.fn() };
    const stops = seatsStopsOf(page, hooks);
    const hero = stops.find((stop) => stop.id === "hero:a")!;
    const other = stops.find((stop) => stop.id === "preconstructed")!;
    hero.inspect!();
    expect(hooks.toggleFilters).toHaveBeenCalledTimes(1);
    padMode = false;
    hero.inspect!();
    expect(hooks.inspectHero).toHaveBeenCalledWith("hero:a");
    other.inspect!();
    expect(hooks.jump).toHaveBeenCalled();
  });
});
