// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-links.js";
import { mount } from "../../shared/__tests__/test-mount.js";
import type { McPackLinks } from "../McPackLinks.js";

const links = {
  groups: [
    {
      label: "Requires",
      links: [
        { id: "a", name: "Pack A", src: null, fit: "contain", letter: "P", openable: true },
        { id: "gone", name: "gone", src: null, fit: "contain", letter: "G", openable: false },
      ],
    },
    {
      label: "Includes",
      links: [{ id: "b", name: "Pack B", src: "blob:b", fit: "contain", letter: "P", openable: true }],
    },
  ],
};

describe("mc-pack-links", () => {
  it("draws each group with its label, a tile for a listed pack and the id for any other", async () => {
    const el = await mount<McPackLinks>("mc-pack-links", { links });
    const groups = [...el.shadowRoot!.querySelectorAll(".group")];
    expect(groups.map((g) => g.querySelector(".label")!.textContent)).toEqual(["Requires", "Includes"]);
    expect(el.shadowRoot!.querySelectorAll("mc-pack-link")).toHaveLength(2);
    expect(el.shadowRoot!.querySelector(".plain")!.textContent).toBe("gone");
    el.remove();
  });

  it("draws nothing without a group", async () => {
    const el = await mount<McPackLinks>("mc-pack-links", { links: { groups: [] } });
    expect(el.shadowRoot!.querySelector(".group")).toBeNull();
    el.remove();
  });
});
