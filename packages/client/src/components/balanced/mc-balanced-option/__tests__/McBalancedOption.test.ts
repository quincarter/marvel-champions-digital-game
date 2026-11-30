// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import type { BalancedEvent, BalancedOptionModel } from "../../balanced.types.js";
import "../mc-balanced-option.js";

afterEach(() => document.body.replaceChildren());

const model: BalancedOptionModel = {
  stop: "mode-normal",
  kind: "radio",
  title: "Play as normal",
  detail: "The cards exactly as written.",
  chosen: true,
  badge: "✓ Selected",
};

describe("mc-balanced-option", () => {
  it("is one radio button that says it is selected in words and in aria-checked", async () => {
    const el = await mount("mc-balanced-option", { model });
    const button = find(el, "button")!;
    expect(button.getAttribute("role")).toBe("radio");
    expect(button.getAttribute("aria-checked")).toBe("true");
    expect(button.getAttribute("data-stop")).toBe("mode-normal");
    expect(wordsOf(el)).toContain("✓ SELECTED");
  });

  it("is a switch for a toggle and raises the event it was given when pressed", async () => {
    const event: BalancedEvent = { type: "toggle", id: "spacePirates" };
    const el = await mount("mc-balanced-option", {
      model: { ...model, stop: "toggle-spacePirates", kind: "check", chosen: false, badge: "Off" },
      event,
    });
    const seen: BalancedEvent[] = [];
    el.addEventListener("mc-balanced", (e) => seen.push((e as CustomEvent<BalancedEvent>).detail));
    expect(find(el, "button")!.getAttribute("role")).toBe("switch");
    find(el, "button")!.click();
    expect(seen).toEqual([event]);
  });
});
