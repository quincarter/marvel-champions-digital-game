// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-detail.js";
import { mount } from "../../shared/__tests__/test-mount.js";
import { ScrollMemory } from "../../../../dom/scroll-memory.js";
import type { McPackDetail } from "../McPackDetail.js";
import type { PackDetailModel } from "../mc-pack-detail.types.js";

const pack = (over: Partial<PackDetailModel> = {}): PackDetailModel => ({
  id: "x",
  pictures: { cover: null, faces: [{ src: null, missing: "Hero", hover: null }], square: null },
  title: { name: "X", byline: "by Y", meta: "Hero pack", chip: "+ Install", solid: true },
  textId: "text:x",
  body: "About X.",
  links: null,
  status: { kind: "none" },
  actions: [{ id: "install", label: "Install", kind: "primary", enabled: true }],
  gear: null,
  gallery: {
    heading: "CARDS · 1 card",
    listId: "gallery:x",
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
    expect(el.shadowRoot!.querySelector(".scroll > mc-pack-text")).toBeNull();
    el.remove();
  });

  it("puts the text under the header on a phone", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack(), size: "phone" });
    expect(el.shadowRoot!.querySelector(".side mc-pack-text")).toBeNull();
    expect(el.shadowRoot!.querySelector(".scroll > mc-pack-text")).not.toBeNull();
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
    expect(el.shadowRoot!.querySelector(".scroll > mc-pack-text")).not.toBeNull();
    el.remove();
  });

  it("offers the scrollers the pad's stick moves: the gallery and the text, the page last while it fits", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack() });
    await Promise.all(
      [
        ...el.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>(
          "mc-pack-gallery, mc-pack-text",
        ),
      ].map((child) => child.updateComplete),
    );
    expect(el.scrollers.map((s) => s.getAttribute("data-key"))).toEqual(["list:gallery", "list:text", "list:page"]);
    el.remove();
  });

  it("puts the page first once it overflows, so the stick moves what is on screen", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack() });
    const page = el.shadowRoot!.querySelector<HTMLElement>(".scroll")!;
    Object.defineProperty(page, "scrollHeight", { value: 900, configurable: true });
    Object.defineProperty(page, "clientHeight", { value: 400, configurable: true });
    expect(el.scrollers[0]!.getAttribute("data-key")).toBe("list:page");
    el.remove();
  });

  it("flows when the page overflows: the page is the only scroller and the parts take their natural height", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack(), size: "phone" });
    el.flow = true;
    await el.updateComplete;
    await Promise.all(
      [
        ...el.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>(
          "mc-pack-gallery, mc-pack-text",
        ),
      ].map((child) => child.updateComplete),
    );
    expect(el.hasAttribute("flow")).toBe(true);
    expect(el.shadowRoot!.querySelector("mc-pack-text")!.hasAttribute("flow")).toBe(true);
    expect(el.shadowRoot!.querySelector("mc-pack-gallery")!.hasAttribute("flow")).toBe(true);
    expect(el.scrollers.map((s) => s.getAttribute("data-key"))).toEqual(["list:page"]);
    el.remove();
  });

  it("keeps a place for each pack's page: a linked pack opens at its top and Back finds the first where it was left", async () => {
    const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "first" }) });
    const page = (): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>(".scroll")!;
    page().scrollTop = 150;
    page().dispatchEvent(new Event("scroll"));
    expect(el.scrollMemory.get("page:first")).toBe(150);
    el.pack = pack({ id: "second" });
    await el.updateComplete;
    expect(el.scrollMemory.get("page:second")).toBe(0);
    expect(page().scrollTop).toBe(0);
    el.pack = pack({ id: "first" });
    await el.updateComplete;
    expect(el.scrollMemory.get("page:first")).toBe(150);
    el.remove();
  });

  describe("keeps the place of a page that has to flow again", () => {
    // A layout stub: the page `.scroll` is 400px tall. A tall pack's page (id "tall") is 1500px once it flows and 700px while
    // it shares its height; a "short" pack fits. A scroller cannot go past what its content allows, as in a browser, so a place
    // restored while the page is not yet flowing is cut to 300.
    let pageHeight = 400;
    let longText = 300;
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
    const saved: Record<string, PropertyDescriptor | undefined> = {};
    const offsets = new WeakMap<Element, number>();
    const host = (el: Element): HTMLElement | null => ((el.getRootNode() as ShadowRoot).host as HTMLElement) ?? null;
    const isPage = (el: Element): boolean =>
      el.classList.contains("scroll") && host(el)?.localName === "mc-pack-detail";
    const tall = (el: Element): boolean => (host(el) as McPackDetail | null)?.pack?.id === "tall";
    const flowing = (el: Element): boolean => host(el)?.hasAttribute("flow") ?? false;
    const max = (el: Element): number => (!tall(el) ? 0 : flowing(el) ? 1100 : 300);

    beforeEach(() => {
      pageHeight = 400;
      longText = 300;
      for (const name of ["scrollTop", "scrollHeight", "clientHeight", "offsetHeight", "offsetTop"]) {
        saved[name] = Object.getOwnPropertyDescriptor(proto, name);
      }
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
      Object.defineProperty(proto, "clientHeight", {
        configurable: true,
        get(this: Element) {
          return isPage(this) ? pageHeight : 0;
        },
      });
      Object.defineProperty(proto, "scrollHeight", {
        configurable: true,
        get(this: Element) {
          if (isPage(this)) return pageHeight + max(this);
          // The text of the pack "long" is taller than its share of a page that fits, as long as it shows that text.
          return this.classList.contains("text") && this.textContent!.includes("A long story") ? longText : 0;
        },
      });
      // Natural heights: every part of a tall pack is 500px, of a short pack 50px.
      Object.defineProperty(proto, "offsetHeight", {
        configurable: true,
        get(this: Element) {
          if (host(this)?.localName !== "mc-pack-detail" || isPage(this)) return 0;
          const id = (host(this) as McPackDetail).pack?.id;
          return id === "tall" ? 500 : id === "mid" ? 450 : 50;
        },
      });
      Object.defineProperty(proto, "offsetTop", { configurable: true, get: () => 0 });
    });

    afterEach(() => {
      for (const [name, descriptor] of Object.entries(saved)) {
        if (descriptor) Object.defineProperty(proto, name, descriptor);
        else delete proto[name];
      }
    });

    const settle = async (el: McPackDetail): Promise<void> => {
      for (let i = 0; i < 4; i++) {
        await el.updateComplete;
        await Promise.resolve();
      }
    };
    const page = (el: McPackDetail): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>(".scroll")!;

    it("puts the place back after opening a short linked pack and coming Back to the tall one", async () => {
      const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "tall" }), size: "phone" });
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(true);
      page(el).scrollTop = 1000;
      expect(el.scrollMemory.get("page:tall")).toBe(1000);
      el.pack = pack({ id: "short" });
      await settle(el);
      // The short pack does not inherit the tall one's layout.
      expect(el.hasAttribute("flow")).toBe(false);
      expect(page(el).scrollTop).toBe(0);
      el.pack = pack({ id: "tall" });
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(true);
      expect(page(el).scrollTop).toBe(1000);
      expect(el.scrollMemory.get("page:tall")).toBe(1000);
      el.remove();
    });

    it("starts each pack shared: one that only just fits does not keep the previous pack's flow", async () => {
      const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "tall" }), size: "phone" });
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(true);
      // "mid" fits when shared (400 of 400) but its parts add up to 450: flowing would keep it flowing, starting shared does not.
      el.pack = pack({ id: "mid" });
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(false);
      el.remove();
    });

    it("flows when the description has more than its share shows, though the page itself fits (PR #1446 review)", async () => {
      const long = pack({ id: "long", body: "A long story" });
      const el = await mount<McPackDetail>("mc-pack-detail", { pack: long, size: "phone" });
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(true);
      expect(el.scrollers.map((s) => s.getAttribute("data-key"))).toEqual(["list:page"]);
      // Its natural height fits, and it stays: shared, at this size, it was cut.
      el.fit();
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(true);
      // On a taller page the share is enough.
      pageHeight = 900;
      longText = 0;
      el.fit();
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(false);
      el.remove();
    });

    it("does not take the last pack's description for the next one's", async () => {
      const el = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "long", body: "A long story" }) });
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(true);
      el.pack = pack({ id: "short" });
      await settle(el);
      expect(el.hasAttribute("flow")).toBe(false);
      el.remove();
    });

    it("puts the place back when the page element is built again over the same memory", async () => {
      const memory = new ScrollMemory();
      const first = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "tall" }), scrollMemory: memory });
      await settle(first);
      page(first).scrollTop = 900;
      first.remove();
      const again = await mount<McPackDetail>("mc-pack-detail", { pack: pack({ id: "tall" }), scrollMemory: memory });
      await settle(again);
      expect(again.hasAttribute("flow")).toBe(true);
      expect(page(again).scrollTop).toBe(900);
      expect(memory.get("page:tall")).toBe(900);
      again.remove();
    });
  });
});
