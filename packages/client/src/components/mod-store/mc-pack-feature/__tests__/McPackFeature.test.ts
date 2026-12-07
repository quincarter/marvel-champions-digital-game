// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-feature.js";
import { hear, mount } from "../../shared/__tests__/test-mount.js";
import type { McPackFeature } from "../McPackFeature.js";
import type { PackFeatureModel } from "../mc-pack-feature.types.js";

const feature: PackFeatureModel = {
  id: "ff-campaign-dh",
  name: "Fantastic Four",
  meta: "Box set · by Someone",
  summary: "The campaign, its scenarios and the First Family.",
  foot: "40 MB",
  badge: "+ Install",
  solid: true,
  letter: "F",
  thumb: { src: "blob:cover", retry: "pack-art:ff-campaign-dh:cover.webp", fit: "cover" },
  eyebrow: "Featured box set",
  contents: "9 packs in one install",
};

describe("mc-pack-feature", () => {
  it("shows the box set's tag, name, summary, contents and chip over its art", async () => {
    const el = await mount<McPackFeature>("mc-pack-feature", { feature });
    const root = el.shadowRoot!;
    expect(root.querySelector(".eyebrow")!.textContent).toContain("Featured box set");
    expect(root.querySelector(".heading")!.textContent).toBe("Fantastic Four");
    expect(root.querySelector(".summary")!.textContent).toContain("First Family");
    expect(root.querySelector(".contents")!.textContent).toBe("9 packs in one install");
    const badge = root.querySelector(".badge")!;
    expect(badge.textContent).toBe("+ Install");
    expect(badge.classList.contains("solid")).toBe(true);
    const art = root.querySelector<HTMLElement & Record<string, unknown>>(".art mc-picture-tile")!;
    expect(art.src).toBe("blob:cover");
    expect(root.querySelector(".backdrop")).not.toBeNull();
    el.remove();
  });

  it("is the pack's tile stop, and a press opens the pack", async () => {
    const el = await mount<McPackFeature>("mc-pack-feature", { feature });
    expect(el.getAttribute("data-stop")).toBe("tile:ff-campaign-dh");
    const heard = hear(el);
    el.click();
    expect(heard).toEqual([{ type: "open-pack", id: "ff-campaign-dh" }]);
    el.remove();
  });

  it("in Select mode a pack that can be installed is a checkbox that toggles, never opening its page", async () => {
    const el = await mount<McPackFeature>("mc-pack-feature", {
      feature: { ...feature, badge: "☐ Not selected", select: { selectable: true, checked: false } },
    });
    expect(el.getAttribute("role")).toBe("checkbox");
    expect(el.getAttribute("aria-checked")).toBe("false");
    expect(el.shadowRoot!.querySelector(".badge")!.textContent).toBe("☐ Not selected");
    const heard = hear(el);
    el.click();
    expect(heard).toEqual([{ type: "toggle-select", id: "ff-campaign-dh" }]);
    el.feature = { ...feature, badge: "☑ Selected", select: { selectable: true, checked: true } };
    await el.updateComplete;
    expect(el.getAttribute("aria-checked")).toBe("true");
    expect(el.hasAttribute("checked")).toBe(true);
    el.remove();
  });

  it("in Select mode a pack that cannot be installed is dimmed and inert", async () => {
    const el = await mount<McPackFeature>("mc-pack-feature", {
      feature: { ...feature, badge: "✓ Installed", select: { selectable: false, checked: false } },
    });
    expect(el.hasAttribute("dim")).toBe(true);
    expect(el.getAttribute("aria-disabled")).toBe("true");
    const heard = hear(el);
    el.click();
    expect(heard).toEqual([]);
    el.remove();
  });

  it("draws no backdrop while the art has not loaded, and says nothing without a feature", async () => {
    const bare = await mount<McPackFeature>("mc-pack-feature", {
      feature: { ...feature, thumb: { src: null, fit: "cover" } },
    });
    expect(bare.shadowRoot!.querySelector(".backdrop")).toBeNull();
    bare.remove();
    const el = await mount<McPackFeature>("mc-pack-feature");
    const heard = hear(el);
    el.click();
    expect(heard).toEqual([]);
    el.remove();
  });
});
