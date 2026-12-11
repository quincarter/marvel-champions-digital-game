// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-link.js";
import { hear, mount } from "../../shared/__tests__/test-mount.js";
import type { McPackLink } from "../McPackLink.js";

const link = { id: "ff-hero-a", name: "Hero A", src: "blob:a", fit: "contain" as const, letter: "H" };

describe("mc-pack-link", () => {
  it("says the pack's name", async () => {
    const el = await mount<McPackLink>("mc-pack-link", { link });
    expect(el.shadowRoot!.querySelector(".name")!.textContent).toBe("Hero A");
    el.remove();
  });

  it("is a stop named link:<id>, and Enter or a tap opens the pack's page", async () => {
    const el = await mount<McPackLink>("mc-pack-link", { link });
    expect(el.getAttribute("data-stop")).toBe("link:ff-hero-a");
    const heard = hear(el);
    el.click();
    expect(heard).toEqual([{ type: "open-pack", id: "ff-hero-a" }]);
    el.remove();
  });
});
