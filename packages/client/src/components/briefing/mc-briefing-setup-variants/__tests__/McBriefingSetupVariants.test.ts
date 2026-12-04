// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { briefingEvents, find, mount, press, wordsOf } from "../../test-support.js";
import "../mc-briefing-setup-variants.js";

afterEach(() => document.body.replaceChildren());

const doom = { id: "doom", name: "Doom Mode", description: "Doom starts early.", on: false, villainStages: [2, 4] };

describe("mc-briefing-setup-variants", () => {
  it("is one focus stop per variant that raises toggle-variant, and says its state in words", async () => {
    const el = await mount("mc-briefing-setup-variants", { variants: [doom] });
    const seen = briefingEvents(el);
    const card = find(el, "mc-press-card")!;
    expect(card.getAttribute("data-stop")).toBe("setup-variant:doom");
    press(card);
    expect(seen).toEqual([{ type: "toggle-variant", id: "doom" }]);
    expect(wordsOf(el)).toContain("Doom Mode");
    expect(card.hasAttribute("selected")).toBe(false);
  });

  it("while on it wears the red frame and names the stages", async () => {
    const el = await mount("mc-briefing-setup-variants", { variants: [{ ...doom, on: true }] });
    expect(find(el, "mc-press-card")!.hasAttribute("selected")).toBe(true);
    expect(wordsOf(el)).toContain("On · villain stages II to IV · Doom starts early.");
  });

  it("says one stage for a single-stage range", async () => {
    const el = await mount("mc-briefing-setup-variants", { variants: [{ ...doom, on: true, villainStages: [2, 2] }] });
    expect(wordsOf(el)).toContain("On · villain stage II · Doom starts early.");
  });

  it("leaves out the shared heading when the easier-start card above carries it", async () => {
    const el = await mount("mc-briefing-setup-variants", { variants: [doom] });
    expect(find(el, "mc-section-heading")).not.toBeNull();
    el.setAttribute("no-heading", "");
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(find(el, "mc-section-heading")).toBeNull();
  });

  it("draws nothing without a variant", async () => {
    const el = await mount("mc-briefing-setup-variants", { variants: [] });
    expect(find(el, "mc-press-card")).toBeNull();
  });
});
