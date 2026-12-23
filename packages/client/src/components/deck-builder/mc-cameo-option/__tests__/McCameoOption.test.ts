// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { inner, mount, press } from "../../shared/test-support.js";
import "../mc-cameo-option.js";
import type { McCameoOption } from "../McCameoOption.js";

afterEach(() => document.body.replaceChildren());

const model = (selected: boolean) => ({
  id: "01002",
  name: "Black Cat",
  hero: "Spider-Man",
  picture: { src: null },
  selected,
  selectedLabel: "chosen",
});

describe("mc-cameo-option", () => {
  it("is a radio stop that presses with the ally's id, ticked when chosen", async () => {
    const el = await mount<McCameoOption>("mc-cameo-option", { model: model(true) });
    expect(el.dataset.stop).toBe("cameo:01002");
    expect(el.getAttribute("role")).toBe("radio");
    expect(el.getAttribute("aria-checked")).toBe("true");
    expect(inner(el, ".tick")!.getAttribute("aria-label")).toBe("chosen");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent).detail.action));
    press(el);
    el.inspect();
    expect(seen).toEqual([
      { type: "cameo-pick", cardId: "01002" },
      { type: "cameo-inspect", cardId: "01002" },
    ]);
  });

  it("presses on a tap, not on a lift after a swipe", async () => {
    const el = await mount<McCameoOption>("mc-cameo-option", { model: model(false) });
    expect(inner(el, ".tick")).toBeNull();
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push(event));
    const at = (type: string, y: number) =>
      new PointerEvent(type, {
        bubbles: true,
        composed: true,
        clientX: 5,
        clientY: y,
        pointerId: 1,
        button: 0,
        pointerType: "touch",
      });
    el.dispatchEvent(at("pointerdown", 200));
    el.dispatchEvent(at("pointermove", 5));
    el.dispatchEvent(at("pointerup", 5));
    expect(seen).toEqual([]);
    el.dispatchEvent(at("pointerdown", 5));
    el.dispatchEvent(at("pointerup", 5));
    expect(seen.length).toBe(1);
  });
});
