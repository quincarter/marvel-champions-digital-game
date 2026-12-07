// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, press, stop, stopKeys } from "../../shared/test-support.js";
import "../mc-show-toggles.js";
import type { McShowToggles } from "../McShowToggles.js";
import type { ShowTogglesModel } from "../mc-show-toggles.types.js";

afterEach(() => document.body.replaceChildren());

const model: ShowTogglesModel = {
  label: "Show",
  toggles: [
    { id: "show-hero", key: "hideHero", label: "Hero", shown: true },
    { id: "show-basic", key: "hideBasic", label: "Basic", shown: false },
  ],
  count: "128 cards",
};

describe("mc-show-toggles", () => {
  it("ticks the chip that is on, so state is never colour alone", async () => {
    const el = await mount<McShowToggles>("mc-show-toggles", { model });
    expect(stopKeys(el)).toEqual(["type:show-hero", "type:show-basic"]);
    expect((stop(el, "type:show-hero") as unknown as { label: string }).label).toBe("✓ Hero");
    expect((stop(el, "type:show-basic") as unknown as { label: string }).label).toBe("Basic");
  });

  it("flips the key it names", async () => {
    const el = await mount<McShowToggles>("mc-show-toggles", { model });
    const seen = builderEvents(el);
    press(stop(el, "type:show-basic"));
    expect(seen).toEqual([{ type: "show", key: "hideBasic" }]);
  });

  it("shows the card count only inline", async () => {
    const el = await mount<McShowToggles>("mc-show-toggles", { model });
    expect(inner(el, ".count")).toBeNull();
    el.inline = true;
    await el.updateComplete;
    expect(inner(el, ".count")!.textContent).toBe("128 cards");
  });

  it("dims a toggle that is unavailable, says why in visible text, and presses nothing", async () => {
    const locked: ShowTogglesModel = {
      ...model,
      toggles: [
        ...model.toggles,
        { id: "show-locked", key: "hideLocked", label: "Locked", shown: true, unavailable: "All unlocked" },
      ],
    };
    const el = await mount<McShowToggles>("mc-show-toggles", { model: locked });
    expect(stopKeys(el)).toEqual(["type:show-hero", "type:show-basic", "type:show-locked"]);
    const chip = stop(el, "type:show-locked") as unknown as { disabled: boolean; reason: string };
    expect(chip.disabled).toBe(true);
    expect(chip.reason).toBe("All unlocked");
    expect(inner(el, ".reason")!.textContent).toBe("All unlocked");
    const seen = builderEvents(el);
    press(stop(el, "type:show-locked"));
    expect(seen).toEqual([]);
  });

  it("presses a Locked toggle that is available and shows no reason line", async () => {
    const open: ShowTogglesModel = {
      ...model,
      toggles: [{ id: "show-locked", key: "hideLocked", label: "Locked", shown: true, unavailable: null }],
    };
    const el = await mount<McShowToggles>("mc-show-toggles", { model: open });
    expect(inner(el, ".reason")).toBeNull();
    const seen = builderEvents(el);
    press(stop(el, "type:show-locked"));
    expect(seen).toEqual([{ type: "show", key: "hideLocked" }]);
  });
});
