// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-gear.js";
import { hear, mount } from "../../shared/__tests__/test-mount.js";
import type { McPackGear } from "../McPackGear.js";

describe("mc-pack-gear", () => {
  it("draws an inline SVG cog and is labelled for assistive tech", async () => {
    const el = await mount<McPackGear>("mc-pack-gear", { pack: "p1", label: "Mod settings" });
    expect(el.shadowRoot!.querySelector("svg")).not.toBeNull();
    expect(el.getAttribute("aria-label")).toBe("Mod settings");
    el.remove();
  });

  it("drops its label from assistive tech when the label goes", async () => {
    const el = await mount<McPackGear>("mc-pack-gear", { pack: "p1", label: "Mod settings" });
    el.label = "";
    await el.updateComplete;
    expect(el.hasAttribute("aria-label")).toBe(false);
    expect(el.getAttribute("data-key")).toBe("gear");
    el.remove();
  });

  it("is the gear stop, and Enter or a tap asks for that pack's settings", async () => {
    const el = await mount<McPackGear>("mc-pack-gear", { pack: "p1", label: "Mod settings" });
    expect(el.getAttribute("data-stop")).toBe("gear");
    const heard = hear(el);
    el.click();
    expect(heard).toEqual([{ type: "mod-settings", pack: "p1" }]);
    el.remove();
  });
});
