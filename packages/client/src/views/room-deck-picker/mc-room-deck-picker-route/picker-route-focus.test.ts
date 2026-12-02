// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import { pickerFocusHandlers, pickerStopsOf, type PickerFocusHooks } from "./picker-route-focus.js";

function setup(over: { running?: string[]; picking?: boolean } = {}) {
  const scroller = { clientHeight: 400, scrollBy: vi.fn(), scrollTo: vi.fn() };
  const backOrClose = vi.fn();
  const hooks = {
    host: { runningKeys: () => over.running ?? [], getScene: () => null },
    backOrClose,
    picking: () => over.picking === true,
    scroller: () => scroller,
  } as unknown as PickerFocusHooks;
  return { handlers: pickerFocusHandlers(["back"], hooks), scroller, backOrClose };
}

afterEach(() => document.body.replaceChildren());

describe("pickerFocusHandlers", () => {
  it("B closes the details first, then leaves: the flow decides, the handler only asks", () => {
    const s = setup();
    s.handlers.onCancel?.();
    expect(s.backOrClose).toHaveBeenCalledTimes(1);
  });

  it("holds the page while a deck is on its way or an overlay is up", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    expect(setup({ picking: true }).handlers.blocked?.()).toBe(true);
    expect(setup({ running: [SCENES.inspect] }).handlers.blocked?.()).toBe(true);
  });

  it("pages, homes and scrolls the list, but the stick leaves a field with the caret alone", () => {
    const s = setup();
    s.handlers.onPage?.(1);
    expect(s.scroller.scrollBy).toHaveBeenLastCalledWith({ top: 340 });
    s.handlers.onHomeEnd?.("home");
    expect(s.scroller.scrollTo).toHaveBeenLastCalledWith({ top: 0 });
    s.handlers.onScroll?.(0, 12, 16);
    expect(s.scroller.scrollBy).toHaveBeenLastCalledWith({ top: 12 });
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    s.scroller.scrollBy.mockClear();
    s.handlers.onScroll?.(0, 12, 16);
    expect(s.scroller.scrollBy).not.toHaveBeenCalled();
  });
});

describe("pickerStopsOf", () => {
  const page = (): HTMLElement => {
    const root = document.createElement("div");
    for (const key of ["back", "search", "deck:a", "panel:use", "panel:close"]) {
      const stop = document.createElement("button");
      stop.dataset.stop = key;
      root.append(stop);
    }
    document.body.append(root);
    return root;
  };

  it("walks every stop in the order drawn", () => {
    expect(pickerStopsOf(page(), false).order).toEqual(["back", "search", "deck:a", "panel:use", "panel:close"]);
  });

  it("with the details as the whole screen, only Back and the panel's own stops remain", () => {
    expect(pickerStopsOf(page(), true).order).toEqual(["back", "panel:use", "panel:close"]);
  });
});
