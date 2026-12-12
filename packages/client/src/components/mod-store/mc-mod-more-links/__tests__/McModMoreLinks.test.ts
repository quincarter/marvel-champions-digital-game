// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-mod-more-links.js";
import { hear, mount, press, stop } from "../../shared/__tests__/test-mount.js";
import type { McModMoreLinks } from "../McModMoreLinks.js";

const more = {
  caption: "More fan packs:",
  links: [
    { id: "discord" as const, label: "Discord" },
    { id: "drive" as const, label: "Shared Drive" },
  ],
};

describe("mc-mod-more-links", () => {
  it("says the caption and a stop for each link, and a press says which", async () => {
    const el = await mount<McModMoreLinks>("mc-mod-more-links", { more });
    expect(el.shadowRoot!.querySelector(".caption")!.textContent).toBe("More fan packs:");
    const heard = hear(el);
    press(stop(el, "more:discord"));
    press(stop(el, "more:drive"));
    expect(heard).toEqual([
      { type: "link", id: "discord" },
      { type: "link", id: "drive" },
    ]);
    el.remove();
  });

  it("draws nothing with no links", async () => {
    const el = await mount<McModMoreLinks>("mc-mod-more-links", { more: { caption: "x", links: [] } });
    expect(el.shadowRoot!.querySelector(".caption")).toBeNull();
    el.remove();
  });
});
