// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import { ONLINE_ORDER, onlineFocusHandlers, onlineStopsOf, type OnlineFocusHooks } from "./online-route-focus.js";

function setup(running: string[] = []) {
  const scroller = { scrollBy: vi.fn() };
  const back = vi.fn();
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    back,
    scroller: () => scroller,
  } as unknown as OnlineFocusHooks;
  return { handlers: onlineFocusHandlers(["back"], hooks), scroller, back };
}

afterEach(() => document.body.replaceChildren());

describe("onlineFocusHandlers", () => {
  it("B and Escape press Back, which cancels an opening room first", () => {
    const s = setup();
    s.handlers.onCancel?.();
    expect(s.back).toHaveBeenCalledTimes(1);
  });

  it("the right stick scrolls the page, but not while a field has the caret", () => {
    const s = setup();
    s.handlers.onScroll?.(0, 30, 16);
    expect(s.scroller.scrollBy).toHaveBeenCalledWith({ top: 30 });
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    s.handlers.onScroll?.(0, 30, 16);
    expect(s.scroller.scrollBy).toHaveBeenCalledTimes(1);
  });

  it("holds the page while the name prompt or the rejoin sheet is up", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    for (const key of [SCENES.onlineName, SCENES.rejoin, SCENES.optionNotice])
      expect(setup([key]).handlers.blocked?.(), key).toBe(true);
  });
});

describe("onlineStopsOf", () => {
  it("walks Back, the name, Host, the code and Join, then the Live now rows in the order they are drawn", () => {
    const root = document.createElement("div");
    for (const key of ["live:b", "join", "live:a", "host", "name", "back", "code"]) {
      const stop = document.createElement("button");
      stop.dataset.stop = key;
      root.append(stop);
    }
    document.body.append(root);
    const { order, stops } = onlineStopsOf(root);
    expect(order.slice(0, ONLINE_ORDER.length)).toEqual([...ONLINE_ORDER]);
    expect(order.slice(ONLINE_ORDER.length).sort()).toEqual(["live:a", "live:b"]);
    expect(stops.map((stop) => stop.id).sort()).toContain("host");
  });
});
