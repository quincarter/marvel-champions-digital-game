// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-detail.js";
import { mount } from "../../shared/__tests__/test-mount.js";
import { settleElements } from "../../../../dom/element-settle.js";
import { ScrollMemory } from "../../../../dom/scroll-memory.js";
import type { McPackDetail } from "../McPackDetail.js";
import type { PackDetailModel } from "../mc-pack-detail.types.js";

const pack = (over: Partial<PackDetailModel> = {}): PackDetailModel => ({
  id: "x",
  placeId: "page:x",
  pictures: { cover: null, faces: [{ src: null, missing: "Hero", hover: null }], square: null },
  title: { name: "X", byline: "by Y", meta: "Hero pack", chip: "+ Install", solid: true },
  body: "About X.",
  links: null,
  status: { kind: "none" },
  actions: [{ id: "install", label: "Install", kind: "primary", enabled: true }],
  gear: null,
  gallery: {
    heading: "CARDS · 1 card",
    sections: [
      {
        title: "Hero",
        cards: [{ key: "card:a", name: "A", typeLine: "Event", quantity: 1, src: null, missing: "A", hover: null }],
      },
    ],
  },
  ...over,
});

describe("mc-pack-detail", () => {
  it("lists the packs it requires and includes under the text, and nothing for a pack with none", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack() });
    expect(el.shadowRoot!.querySelector("mc-pack-links")).toBeNull();
    el.pack = pack({
      links: {
        groups: [
          {
            id: "requires",
            label: "Requires",
            links: [{ id: "a", group: "requires", name: "A", src: null, fit: "contain", letter: "A", openable: true }],
          },
        ],
      },
    });
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-pack-links")).not.toBeNull();
    el.remove();
  });

  it("composes the pictures, title, text, gallery, status and buttons", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack() });
    const root = el.shadowRoot!;
    for (const tag of [
      "mc-pack-faces",
      "mc-pack-title",
      "mc-pack-text",
      "mc-pack-gallery",
      "mc-pack-status",
      "mc-pack-actions",
    ]) {
      expect(root.querySelector(tag), tag).not.toBeNull();
    }
    el.remove();
  });

  it("puts the text beside the pictures, under the title, on a wide screen", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack(), size: "wide" });
    expect(el.shadowRoot!.querySelector(".side mc-pack-text")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".scroller > mc-pack-text")).toBeNull();
    el.remove();
  });

  it("puts the text under the header on a phone", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack(), size: "phone" });
    expect(el.shadowRoot!.querySelector(".side mc-pack-text")).toBeNull();
    expect(el.shadowRoot!.querySelector(".scroller > mc-pack-text")).not.toBeNull();
    el.remove();
  });

  it("marks a pack with neither a cover nor a card as square, and one with no cards as having no gallery", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", {
      pack: pack({
        pictures: { cover: null, faces: [], square: { src: null, missing: "X", fit: "contain" } },
        gallery: null,
      }),
    });
    expect(el.hasAttribute("square")).toBe(true);
    expect(el.hasAttribute("gallery")).toBe(false);
    expect(el.shadowRoot!.querySelector("mc-pack-gallery")).toBeNull();
    // A square pack's text goes under its header on any width.
    expect(el.shadowRoot!.querySelector(".scroller > mc-pack-text")).not.toBeNull();
    el.remove();
  });

  it("offers the page as the one scroller the pad's stick moves: the text and the gallery run at their full height", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack() });
    expect(el.scrollers.map((s) => s.getAttribute("data-key"))).toEqual(["list:page"]);
    expect(el.scrollers[0]).toBe(el.pageScroller);
    el.remove();
  });

  it("opens a pack at its top however it was left before, and only the same opening again (Back) where it was left", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "b", placeId: "page:b:1" }) });
    const page = (): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>(".scroller")!;
    const show = async (id: string, placeId: string): Promise<void> => {
      el.pack = pack({ id, placeId });
      await settleElements(el);
    };
    page().scrollTop = 150;
    page().dispatchEvent(new Event("scroll"));
    await show("a", "page:a:2");
    expect(page().scrollTop).toBe(0);
    await show("b", "page:b:3");
    expect(page().scrollTop).toBe(0);
    // Two openings of one pack, straight after each other, are two places as well.
    await show("b", "page:b:1");
    expect(page().scrollTop).toBe(150);
    el.remove();
  });

  it("keeps a place for each pack's page: a linked pack opens at its top and Back finds the first where it was left", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "first", placeId: "page:first" }) });
    const page = (): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>(".scroller")!;
    page().scrollTop = 150;
    page().dispatchEvent(new Event("scroll"));
    expect(el.scrollMemory.get("page:first")).toBe(150);
    el.pack = pack({ id: "second", placeId: "page:second" });
    await el.updateComplete;
    expect(el.scrollMemory.get("page:second")).toBe(0);
    expect(page().scrollTop).toBe(0);
    el.pack = pack({ id: "first", placeId: "page:first" });
    await el.updateComplete;
    expect(el.scrollMemory.get("page:first")).toBe(150);
    el.remove();
  });

  describe("keeps the place of a long page", () => {
    // A layout stub: a tall pack's page (id "tall") can scroll to 1100 once its gallery has drawn its cards, and nowhere before
    // (the gallery draws a moment after the page does); every other pack's page fits. A scroller cannot go past what its
    // content allows, as in a browser, so a place restored before the gallery has drawn is cut to 0.
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
    const saved: Record<string, PropertyDescriptor | undefined> = {};
    const offsets = new WeakMap<Element, number>();
    const host = (el: Element): HTMLElement | null => ((el.getRootNode() as ShadowRoot).host as HTMLElement) ?? null;
    const isPage = (el: Element): boolean =>
      el.classList.contains("scroller") && host(el)?.localName === "mc-pack-detail";
    const tall = (el: Element): boolean => (host(el) as McPackDetail | null)?.pack?.id === "tall";
    const galleryDrawn = (el: Element): boolean =>
      host(el)
        ?.shadowRoot?.querySelector("mc-pack-gallery")
        ?.shadowRoot?.querySelector(".head")
        ?.textContent?.includes("Tall") ?? false;
    const max = (el: Element): number => (tall(el) && galleryDrawn(el) ? 1100 : 0);
    /** A pack whose gallery heads its one group with `group`, so a change of pack redraws the gallery. */
    const packWith = (id: string, group: string): PackDetailModel => {
      const base = pack({ id, placeId: `page:${id}` });
      return { ...base, gallery: { ...base.gallery!, sections: [{ ...base.gallery!.sections[0]!, title: group }] } };
    };

    beforeEach(() => {
      saved["scrollTop"] = Object.getOwnPropertyDescriptor(proto, "scrollTop");
      Object.defineProperty(proto, "scrollTop", {
        configurable: true,
        get(this: Element) {
          return offsets.get(this) ?? 0;
        },
        set(this: Element, value: number) {
          const next = isPage(this) ? Math.min(Math.max(0, value), max(this)) : value;
          if (next === (offsets.get(this) ?? 0)) return;
          offsets.set(this, next);
          this.dispatchEvent(new Event("scroll"));
        },
      });
    });

    afterEach(() => {
      for (const [name, descriptor] of Object.entries(saved)) {
        if (descriptor) Object.defineProperty(proto, name, descriptor);
        else delete proto[name];
      }
    });

    const settle = async (el: McPackDetail): Promise<void> => {
      await settleElements(el);
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    const page = (el: McPackDetail): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>(".scroller")!;

    it("puts the place back after opening a short linked pack and coming Back to the tall one", async () => {
      const el = await mount<McPackDetail>("mc-pack-detail", { pack: packWith("tall", "Tall"), size: "phone" });
      await settle(el);
      page(el).scrollTop = 1000;
      expect(el.scrollMemory.get("page:tall")).toBe(1000);
      el.pack = packWith("short", "Hero");
      await settle(el);
      expect(page(el).scrollTop).toBe(0);
      el.pack = packWith("tall", "Tall");
      await settle(el);
      // The page was short when its place was first restored (the gallery had not drawn): it is put back once it has.
      expect(page(el).scrollTop).toBe(1000);
      expect(el.scrollMemory.get("page:tall")).toBe(1000);
      el.remove();
    });

    it("puts the place back when the page element is built again over the same memory", async () => {
      const memory = new ScrollMemory();
      const first = await mount<McPackDetail>("mc-pack-detail", {
        pack: packWith("tall", "Tall"),
        scrollMemory: memory,
      });
      await settle(first);
      page(first).scrollTop = 900;
      first.remove();
      const again = await mount<McPackDetail>("mc-pack-detail", {
        pack: packWith("tall", "Tall"),
        scrollMemory: memory,
      });
      await settle(again);
      expect(page(again).scrollTop).toBe(900);
      expect(memory.get("page:tall")).toBe(900);
      again.remove();
    });
  });
});
