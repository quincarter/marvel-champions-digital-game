// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-link.js";
import { hear, mount } from "../../shared/__tests__/test-mount.js";
import type { McPackLink } from "../McPackLink.js";

const link = {
  id: "ff-hero-a",
  group: "requires" as const,
  name: "Hero A",
  src: "blob:a",
  fit: "contain" as const,
  letter: "H",
};

describe("mc-pack-link", () => {
  it("says the pack's name", async () => {
    const el = await mount<McPackLink>("mc-pack-link", { link });
    expect(el.shadowRoot!.querySelector(".name")!.textContent).toBe("Hero A");
    el.remove();
  });

  it("is a stop named link:<group>:<id>, and Enter or a tap opens the pack's page saying which stop was pressed", async () => {
    const el = await mount<McPackLink>("mc-pack-link", { link });
    expect(el.getAttribute("data-stop")).toBe("link:requires:ff-hero-a");
    const heard = hear(el);
    el.click();
    expect(heard).toEqual([{ type: "open-pack", id: "ff-hero-a", from: "link:requires:ff-hero-a" }]);
    el.remove();
  });

  it("an included pack has its own stop", async () => {
    const el = await mount<McPackLink>("mc-pack-link", { link: { ...link, group: "includes" } });
    expect(el.getAttribute("data-stop")).toBe("link:includes:ff-hero-a");
    el.remove();
  });
});
