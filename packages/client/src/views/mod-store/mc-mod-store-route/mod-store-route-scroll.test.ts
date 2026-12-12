// @vitest-environment happy-dom
/**
 * PageUp / PageDown and the right stick on a pack's page (owner review of #1446: the touch test does not exercise this path).
 * The real focus handlers (`modStoreFocusHandlers`) drive the real page (`McModStorePage.scrollList`), with the layout numbers
 * stubbed since happy-dom has none: which region moves, and the fall back to the page around it.
 */
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../../../views/mod-store/mc-mod-store-page/mc-mod-store-page.js";
import type { ModStoreFlow } from "../../../scenes/mod-store/flow.js";
import type { McModStorePage } from "../mc-mod-store-page/mc-mod-store-page.js";
import type { ModStorePageModel } from "../mc-mod-store-page/mc-mod-store-page.types.js";
import { modStoreFocusHandlers, type ModStoreFocusHooks } from "./mod-store-route-focus.js";

const model = (): ModStorePageModel => ({
  header: {
    backLabel: "Back",
    heading: "Mod Store",
    badge: "",
    installedText: "",
    aboutLabel: "About",
    backGlyph: undefined,
    aboutGlyph: undefined,
  },
  browse: null,
  settings: null,
  notice: null,
  detail: {
    id: "x",
    pictures: { cover: null, faces: [{ src: null, missing: "H", hover: null }], square: null },
    title: { name: "X", byline: "by Y", meta: "Hero pack", chip: "+ Install", solid: true },
    textId: "text:x",
    body: "About X.",
    links: null,
    status: { kind: "none" },
    actions: [{ id: "install", label: "Install", kind: "primary", enabled: true }],
    gear: null,
    gallery: {
      heading: "CARDS",
      listId: "gallery:x",
      sections: [
        {
          title: "Hero",
          cards: [{ key: "card:a", name: "A", typeLine: "Event", quantity: 1, src: null, missing: "A", hover: null }],
        },
      ],
    },
  },
});

/** Pretends `el` is `client` tall with `content` of content (what layout would say). */
function size(el: HTMLElement, client: number, content: number): void {
  Object.defineProperty(el, "clientHeight", { value: client, configurable: true });
  Object.defineProperty(el, "scrollHeight", { value: content, configurable: true });
}

async function setup() {
  const page = document.createElement("mc-mod-store-page") as McModStorePage;
  page.model = model();
  document.body.append(page);
  await page.updateComplete;
  const detail = page.shadowRoot!.querySelector("mc-pack-detail")!;
  await detail.updateComplete;
  for (const child of detail.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>(
    "mc-pack-gallery, mc-pack-text",
  )) {
    await child.updateComplete;
  }
  const outer = detail.pageScroller!;
  const gallery = detail.shadowRoot!.querySelector("mc-pack-gallery")!.scroller!;
  const text = detail.shadowRoot!.querySelector("mc-pack-text")!.scroller!;
  let focused: string | null = null;
  const hooks = {
    host: { runningKeys: () => [], getScene: () => null },
    flow: {} as ModStoreFlow,
    scroll: (pixels: number) => page.scrollList(focused, pixels),
    height: () => 360,
  } as unknown as ModStoreFocusHooks;
  const handlers = modStoreFocusHandlers(["back"], hooks);
  return {
    page,
    outer,
    gallery,
    text,
    focus: (key: string | null) => (focused = key),
    pageDown: () => handlers.onPage?.(1),
    pageUp: () => handlers.onPage?.(-1),
    stick: (dy: number) => handlers.onScroll?.(0, dy, 16),
  };
}

afterEach(() => document.body.replaceChildren());

describe("the pad and keyboard on a pack's page", () => {
  it("move the outer page, not the gallery, while the page overflows (a short screen)", async () => {
    const s = await setup();
    size(s.outer, 200, 900);
    size(s.gallery, 150, 4000);
    size(s.text, 84, 400);
    s.focus(null);
    s.pageDown();
    expect(s.outer.scrollTop).toBe(180);
    s.stick(40);
    expect(s.outer.scrollTop).toBe(220);
    s.pageUp();
    expect(s.outer.scrollTop).toBe(40);
    expect(s.gallery.scrollTop).toBe(0);
    expect(s.text.scrollTop).toBe(0);
  });

  it("move the gallery when the page fits and the focus is on a card in it", async () => {
    const s = await setup();
    size(s.outer, 500, 500);
    size(s.gallery, 300, 4000);
    s.focus("card:a");
    s.pageDown();
    expect(s.gallery.scrollTop).toBe(180);
    expect(s.outer.scrollTop).toBe(0);
    s.stick(-60);
    expect(s.gallery.scrollTop).toBe(120);
  });

  it("move the first region that can scroll when nothing is focused and the page fits", async () => {
    const s = await setup();
    size(s.outer, 500, 500);
    size(s.gallery, 300, 4000);
    size(s.text, 84, 400);
    s.focus(null);
    s.pageDown();
    expect(s.gallery.scrollTop).toBe(180);
    // A gallery with nothing to scroll leaves it to the next one that can: the description.
    size(s.gallery, 300, 300);
    s.gallery.scrollTop = 0;
    s.pageDown();
    expect(s.text.scrollTop).toBe(180);
  });

  it("fall back to the page around a region that cannot move further that way", async () => {
    const s = await setup();
    size(s.outer, 200, 900);
    size(s.gallery, 150, 400);
    s.focus("card:a");
    // The gallery is at its end going down, so the page takes it.
    s.gallery.scrollTop = 250;
    s.pageDown();
    expect(s.gallery.scrollTop).toBe(250);
    expect(s.outer.scrollTop).toBe(180);
    // At its top going up, the same.
    s.gallery.scrollTop = 0;
    s.pageUp();
    expect(s.outer.scrollTop).toBe(0);
    s.outer.scrollTop = 300;
    s.pageUp();
    expect(s.outer.scrollTop).toBe(120);
    expect(s.gallery.scrollTop).toBe(0);
  });

  it("does nothing when no region can move", async () => {
    const s = await setup();
    size(s.outer, 500, 500);
    size(s.gallery, 300, 300);
    size(s.text, 84, 84);
    s.pageDown();
    expect([s.outer, s.gallery, s.text].map((one) => one.scrollTop)).toEqual([0, 0, 0]);
  });

  it("stay inside the settings sheet while it is open, whatever is focused and wherever its list stands", async () => {
    const s = await setup();
    s.page.model = {
      ...model(),
      settings: { heading: "X", kicker: "Mod settings", closeLabel: "Close", rows: [] },
    };
    await s.page.updateComplete;
    const sheetHost = s.page.shadowRoot!.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>(
      "mc-mod-settings-sheet",
    )!;
    await sheetHost.updateComplete;
    const sheet = sheetHost.shadowRoot!.querySelector<HTMLElement>(".scroller")!;
    size(s.outer, 200, 900);
    size(s.gallery, 150, 4000);
    size(s.text, 84, 400);
    s.outer.scrollTop = 300;
    const behind = () => [s.outer, s.gallery, s.text].map((one) => one.scrollTop);

    // A list that fits: nothing moves, the page under it least of all.
    size(sheet, 300, 300);
    for (const key of [null, "settings-close", "card:a"]) {
      s.focus(key);
      s.pageDown();
      s.pageUp();
      s.stick(40);
      s.stick(-40);
      expect([sheet.scrollTop, ...behind()]).toEqual([0, 300, 0, 0]);
    }

    // A long one: it moves, and stops at both ends.
    size(sheet, 300, 480);
    s.focus(null);
    s.pageDown();
    expect(sheet.scrollTop).toBe(180);
    s.pageDown();
    expect([sheet.scrollTop, ...behind()]).toEqual([180, 300, 0, 0]);
    s.pageUp();
    expect(sheet.scrollTop).toBe(0);
    s.pageUp();
    expect([sheet.scrollTop, ...behind()]).toEqual([0, 300, 0, 0]);
  });
});
