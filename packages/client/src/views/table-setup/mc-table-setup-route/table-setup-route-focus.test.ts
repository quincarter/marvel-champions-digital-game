// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ScreenHost } from "../../../services/screen-host.js";
import { tableSetupFocusHandlers, tableSetupStopsOf } from "./table-setup-route-focus.js";

vi.mock("../../../router/app-router.js", () => ({ appRouter: () => ({ current: { scene: "Setup" } }) }));

afterEach(() => document.body.replaceChildren());

const host = (running: readonly string[] = []): ScreenHost => ({
  key: "Setup",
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

function handlersOf(canDeal: boolean, running: readonly string[] = []) {
  const hooks = {
    host: host(running),
    back: vi.fn(),
    canDeal: () => canDeal,
    hasStop: (key: string) => key === "deal-it-out",
    zoom: vi.fn(),
    zoomEnabled: () => true,
    focusChanged: vi.fn(),
  };
  return { h: tableSetupFocusHandlers(["deal-it-out"], hooks), hooks };
}

describe("Set up the table's page focus", () => {
  it("B is Back; Start deals only while dealing is open; a hold of Y zooms the focused set", () => {
    const { h, hooks } = handlersOf(true);
    h.onCancel!();
    expect(hooks.back).toHaveBeenCalled();
    expect(h.primary!()).toBe("deal-it-out");
    expect(handlersOf(false).h.primary!()).toBeNull();
    h.onInspectZoom!(true);
    expect(hooks.zoom).toHaveBeenCalledWith(true);
    expect(h.zoomEnabled!()).toBe(true);
    h.onFocusChange!("modular:x");
    expect(hooks.focusChanged).toHaveBeenCalled();
  });

  it("an overlay over the page (a set's cards, Inspect) holds it", () => {
    expect(handlersOf(true).h.blocked!()).toBe(false);
    expect(handlersOf(true, ["SyncConflict"]).h.blocked!()).toBe(true);
  });

  it("walks the page's stops in document order with Random for the first player after the last seat", () => {
    const page = document.createElement("div");
    page.innerHTML = ["back", "first-player:random", "first-player:0", "first-player:1", "deal-it-out"]
      .map((key) => `<button data-stop="${key}">${key}</button>`)
      .join("");
    document.body.append(page);
    expect(tableSetupStopsOf(page).order).toEqual([
      "back",
      "first-player:0",
      "first-player:1",
      "first-player:random",
      "deal-it-out",
    ]);
  });
});
