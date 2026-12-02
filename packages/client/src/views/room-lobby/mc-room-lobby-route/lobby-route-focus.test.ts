// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import { lobbyFocusHandlers, type LobbyFocusHooks } from "./lobby-route-focus.js";

function setup(over: { running?: string[]; start?: boolean } = {}) {
  const leave = vi.fn();
  const stepTab = vi.fn();
  const scrollList = vi.fn();
  const hooks = {
    host: { runningKeys: () => over.running ?? [], getScene: () => null },
    leave,
    hasStart: () => over.start === true,
    stepTab,
    scrollList,
    height: () => 1000,
  } as unknown as LobbyFocusHooks;
  return { handlers: lobbyFocusHandlers(["back"], hooks), leave, stepTab, scrollList };
}

afterEach(() => document.body.replaceChildren());

describe("lobbyFocusHandlers", () => {
  it("B leaves the room, LB / RB step the tabs and Start is the primary stop only while it is drawn", () => {
    const s = setup({ start: true });
    s.handlers.onCancel?.();
    expect(s.leave).toHaveBeenCalledTimes(1);
    s.handlers.onTab?.(-1);
    expect(s.stepTab).toHaveBeenCalledWith(-1);
    expect(s.handlers.primary?.()).toBe("start");
    expect(setup().handlers.primary?.()).toBeNull();
  });

  it("pages by 60% of the height (at least 80px) and scrolls with the stick, but not under a field's caret", () => {
    const s = setup();
    s.handlers.onPage?.(1);
    expect(s.scrollList).toHaveBeenLastCalledWith(600);
    s.handlers.onScroll?.(0, 25, 16);
    expect(s.scrollList).toHaveBeenLastCalledWith(25);
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    s.scrollList.mockClear();
    s.handlers.onScroll?.(0, 25, 16);
    expect(s.scrollList).not.toHaveBeenCalled();
  });

  it("holds the page while an overlay (the mode picker, a confirm, Inspect) is up", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    for (const key of [SCENES.roomModePicker, SCENES.endTurnConfirm, SCENES.inspect, SCENES.epicSheet])
      expect(setup({ running: [key] }).handlers.blocked?.(), key).toBe(true);
  });
});
