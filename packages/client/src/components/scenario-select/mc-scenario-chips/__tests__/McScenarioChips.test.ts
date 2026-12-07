// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { inner, mount, press, selectEvents } from "../../test-support.js";
import "../mc-scenario-chips.js";

afterEach(() => document.body.replaceChildren());

const chips = [
  { id: "product:core", label: "Core Set", selected: true },
  { id: "product:hood", label: "The Hood", selected: false },
];

describe("mc-scenario-chips", () => {
  it("draws one chip per pack, a chosen one marked by a check, each a focus stop", async () => {
    const el = await mount("mc-scenario-chips", { chips });
    const drawn = [...el.shadowRoot!.querySelectorAll<HTMLElement>("mc-filter-chip")];
    expect(drawn.map((chip) => chip.dataset.stop)).toEqual([
      "scenario-chip:product:core",
      "scenario-chip:product:hood",
    ]);
    expect((drawn[0] as unknown as { text: string }).text).toBe("\u2713 Core Set");
    expect((drawn[1] as unknown as { text: string }).text).toBe("The Hood");
  });

  it("raises one press of the chip key from a tap on its button", async () => {
    const el = await mount("mc-scenario-chips", { chips });
    const seen = selectEvents(el);
    const hood = inner<HTMLElement>(el, '[data-id="product:hood"]')!;
    press(hood.shadowRoot!.querySelector("mc-button")!);
    expect(seen).toEqual([{ type: "press", key: "scenario-chip:product:hood" }]);
  });

  it("raises exactly one press from a focus stop click() (Enter or the pad), not one per route", async () => {
    const el = await mount("mc-scenario-chips", { chips });
    const seen = selectEvents(el);
    inner<HTMLElement>(el, '[data-id="product:hood"]')!.click();
    expect(seen).toEqual([{ type: "press", key: "scenario-chip:product:hood" }]);
  });

  it("raises nothing from a bare pointer-less click on the chip (no second route beside the activation contract)", async () => {
    const el = await mount("mc-scenario-chips", { chips });
    const seen = selectEvents(el);
    press(inner<HTMLElement>(el, '[data-id="product:hood"]')!);
    expect(seen).toEqual([]);
  });

  it("dims a disabled chip with its reason and presses nothing", async () => {
    const el = await mount("mc-scenario-chips", {
      chips: [...chips, { id: "my-packs", label: "My packs", selected: false, disabled: "All unlocked" }],
    });
    const seen = selectEvents(el);
    const mine = inner<HTMLElement>(el, '[data-id="my-packs"]')! as unknown as HTMLElement & {
      disabled: boolean;
      reason: string;
    };
    expect(mine.disabled).toBe(true);
    expect(mine.reason).toBe("All unlocked");
    press(mine.shadowRoot!.querySelector("mc-button")!);
    mine.click();
    expect(seen).toEqual([]);
  });

  it("is one sideways row with the rail attribute", async () => {
    const el = await mount("mc-scenario-chips", { chips, rail: true });
    expect(el.hasAttribute("rail")).toBe(true);
  });
});
