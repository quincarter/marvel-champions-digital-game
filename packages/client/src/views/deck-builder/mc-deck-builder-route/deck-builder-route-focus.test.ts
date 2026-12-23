// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import { builderFocusHandlers, type BuilderFocusHooks } from "./deck-builder-route-focus.js";

function setup(running: string[] = []) {
  const scroller = { clientHeight: 500, scrollBy: vi.fn() };
  const back = { id: "back", activate: vi.fn() };
  const actions = { stepTabs: vi.fn() };
  const hooks = {
    host: {
      isActive: (key: string) => running.includes(key),
      runningKeys: () => running,
      getScene: () => null,
    },
    page: () => ({ mainScroller: scroller }),
    actions: () => actions,
    stops: () => new Map([["back", back]]),
  } as unknown as BuilderFocusHooks;
  return { handlers: builderFocusHandlers(["x"], hooks), scroller, back, actions };
}

afterEach(() => document.body.replaceChildren());

describe("builderFocusHandlers", () => {
  it("B presses Back, LB / RB step the tabs, paging and Home / End scroll the main list", () => {
    const s = setup();
    s.handlers.onCancel?.();
    expect(s.back.activate).toHaveBeenCalledTimes(1);
    s.handlers.onTab?.(1);
    expect(s.actions.stepTabs).toHaveBeenCalledWith(1);
    s.handlers.onPage?.(-1);
    expect(s.scroller.scrollBy).toHaveBeenLastCalledWith({ top: -450 });
    s.handlers.onHomeEnd?.("home");
    expect(s.scroller.scrollBy).toHaveBeenLastCalledWith({ top: -1e9 });
  });

  it("holds the page while Inspect, a sheet or the aspect lesson is up", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    for (const key of [SCENES.inspect, SCENES.searchHelp, SCENES.poolPick, SCENES.aspectLesson, SCENES.cameoPick])
      expect(setup([key]).handlers.blocked?.(), key).toBe(true);
  });

  it("the right stick does not scroll while a field has the caret", () => {
    const s = setup();
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    s.handlers.onScroll?.(0, 20, 16);
    expect(s.scroller.scrollBy).not.toHaveBeenCalled();
  });
});
