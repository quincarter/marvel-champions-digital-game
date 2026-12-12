// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-detail.js";
import { mount } from "../../shared/__tests__/test-mount.js";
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
});
