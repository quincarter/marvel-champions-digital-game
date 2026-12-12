// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-links.js";
import { hear, mount } from "../../shared/__tests__/test-mount.js";
import { focusStopsOf } from "../../../../dom/element-stops.js";
import type { McPackLinks } from "../McPackLinks.js";

const GROUP_a = "requires" as const;
const GROUP_gone = "requires" as const;
const GROUP_b = "includes" as const;
const links = {
  groups: [
    {
      id: "requires" as const,
      label: "Requires",
      links: [
        { id: "a", group: GROUP_a, name: "Pack A", src: null, fit: "contain", letter: "P", openable: true },
        { id: "gone", group: GROUP_gone, name: "gone", src: null, fit: "contain", letter: "G", openable: false },
      ],
    },
    {
      id: "includes" as const,
      label: "Includes",
      links: [{ id: "b", group: GROUP_b, name: "Pack B", src: "blob:b", fit: "contain", letter: "P", openable: true }],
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

  it("keeps the label in its own element, apart from the tiles' grid", async () => {
    const el = await mount<McPackLinks>("mc-pack-links", { links });
    for (const group of el.shadowRoot!.querySelectorAll(".group")) {
      expect(group.querySelector(":scope > .label")).not.toBeNull();
      expect(group.querySelector(":scope > .tiles")).not.toBeNull();
      expect(group.querySelector(".tiles .label")).toBeNull();
    }
    el.remove();
  });

  it("a tile stays its pack's when a pack or a group arrives in front of it, so a press begun on it ends on it", async () => {
    const link = (id: string, group: "requires" | "includes") => ({
      id,
      group,
      name: id,
      src: null,
      fit: "contain" as const,
      letter: "P",
      openable: true,
    });
    const el = await mount<McPackLinks>("mc-pack-links", {
      links: { groups: [{ id: "includes", label: "Includes", links: [link("a", "includes"), link("b", "includes")] }] },
    });
    const heard = hear(el);
    const tiles = () => [...el.shadowRoot!.querySelectorAll("mc-pack-link")];
    const [a, b] = tiles();
    el.links = {
      groups: [
        { id: "requires", label: "Requires", links: [link("r", "requires")] },
        {
          id: "includes",
          label: "Includes",
          links: [link("new", "includes"), link("b", "includes"), link("a", "includes")],
        },
      ],
    };
    await el.updateComplete;
    await Promise.all(tiles().map((tile) => tile.updateComplete));
    expect(tiles().map((tile) => tile.link?.id)).toEqual(["r", "new", "b", "a"]);
    expect(tiles()[3]).toBe(a);
    expect(tiles()[2]).toBe(b);
    (a as HTMLElement).click();
    expect(heard).toEqual([{ type: "open-pack", id: "a", from: "link:includes:a" }]);
    el.remove();
  });

  it("draws nothing without a group", async () => {
    const el = await mount<McPackLinks>("mc-pack-links", { links: { groups: [] } });
    expect(el.shadowRoot!.querySelector(".group")).toBeNull();
    el.remove();
  });

  it("a pack in both groups has two stops, both reached through the focus-stop route, each opening with its own key", async () => {
    const both = {
      groups: [
        {
          id: "requires" as const,
          label: "Requires",
          links: [
            {
              id: "a",
              group: "requires" as const,
              name: "A",
              src: null,
              fit: "contain" as const,
              letter: "A",
              openable: true,
            },
          ],
        },
        {
          id: "includes" as const,
          label: "Includes",
          links: [
            {
              id: "a",
              group: "includes" as const,
              name: "A",
              src: null,
              fit: "contain" as const,
              letter: "A",
              openable: true,
            },
          ],
        },
      ],
    };
    const el = await mount<McPackLinks>("mc-pack-links", { links: both });
    const heard = hear(el);
    const stops = focusStopsOf(el.shadowRoot!, () => ({ x: 0, y: 0, width: 10, height: 10 }), {
      onDuplicate: () => undefined,
    });
    expect([...stops.keys()].sort()).toEqual(["link:includes:a", "link:requires:a"]);
    stops.get("link:includes:a")!.element!.click();
    stops.get("link:requires:a")!.element!.click();
    expect(heard).toEqual([
      { type: "open-pack", id: "a", from: "link:includes:a" },
      { type: "open-pack", id: "a", from: "link:requires:a" },
    ]);
    el.remove();
  });
});
