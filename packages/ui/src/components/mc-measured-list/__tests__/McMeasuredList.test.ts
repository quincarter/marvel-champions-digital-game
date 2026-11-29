import { html } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-measured-list";
import type { McMeasuredList } from "../McMeasuredList";
import type { MeasuredLayout } from "../mc-measured-list.types";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

/** A grid that fits as many 100px cells as the width allows; each cell is 100px tall. */
const layout = (width: number): MeasuredLayout => ({
  columns: Math.max(1, Math.floor(width / 100)),
  rowHeight: 100,
  vars: { "--cell-width": "100px" },
});

interface Rig {
  width: number;
  resize: () => void;
}

function stubResize(): Rig {
  const rig: Rig = { width: 400, resize: () => undefined };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: () => void) {
        rig.resize = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  return rig;
}

async function mount(rig: Rig, ids: string[], pressed: string[] = []) {
  const el = document.createElement("mc-measured-list") as McMeasuredList;
  // The list is sized by its windowed list, which reads the box it is in.
  const state = { ids };
  el.count = ids.length;
  el.layout = layout;
  el.itemAt = (index) => {
    const id = state.ids[index]!;
    return { key: id, template: html`<button data-id=${id} @click=${() => pressed.push(id)}>${id}</button>` };
  };
  el.version = state.ids;
  document.body.append(el);
  const list = (): HTMLElement => el.scroller!;
  await el.updateComplete;
  Object.defineProperty(list(), "clientHeight", { value: 300, configurable: true });
  Object.defineProperty(list(), "clientWidth", { get: () => rig.width, configurable: true });
  rig.resize();
  await el.updateComplete;
  await (list() as unknown as { updateComplete: Promise<boolean> }).updateComplete;
  await el.updateComplete;
  return {
    el,
    set(next: string[]) {
      state.ids = next;
      el.count = next.length;
      el.version = next;
    },
    built: () => [...list().shadowRoot!.querySelectorAll<HTMLElement>("[data-id]")].map((b) => b.dataset.id),
    button: (id: string) => list().shadowRoot!.querySelector<HTMLButtonElement>(`[data-id="${id}"]`),
  };
}

const ids = (n: number): string[] => Array.from({ length: n }, (_, i) => `c${i}`);

describe("mc-measured-list", () => {
  it("measures its own width, asks the layout for it and sets the layout's variables for the items", async () => {
    const rig = stubResize();
    const { el } = await mount(rig, ids(12));
    expect(el.width).toBe(400);
    expect(el.geometry?.columns).toBe(4);
    expect(el.scroller!.columns).toBe(4);
    expect(el.scroller!.style.getPropertyValue("--cell-width")).toBe("100px");
  });

  it("follows a resize across column counts, keeping each card's own control", async () => {
    const rig = stubResize();
    const m = await mount(rig, ids(12));
    const c1 = m.button("c1")!;
    rig.width = 200;
    rig.resize();
    await m.el.updateComplete;
    await m.el.updateComplete;
    expect(m.el.scroller!.columns).toBe(2);
    // c1 stays in the first row, so it is the same control.
    expect(m.button("c1")).toBe(c1);
    expect(m.el.geometry?.columns).toBe(2);
  });

  it("keeps a valid window when a filter shrinks the list while it is scrolled deep", async () => {
    const rig = stubResize();
    const m = await mount(rig, ids(400));
    m.el.scroller!.scrollTop = 9000;
    m.el.scroller!.dispatchEvent(new Event("scroll"));
    await m.el.updateComplete;
    await m.el.scroller!.updateComplete;
    expect(m.built()).not.toContain("c0");
    m.set(ids(3));
    await m.el.updateComplete;
    await m.el.scroller!.updateComplete;
    expect(m.built()).toEqual(["c0", "c1", "c2"]);
  });

  it("scrolls back to the top when topKey changes", async () => {
    const rig = stubResize();
    const m = await mount(rig, ids(400));
    m.el.topKey = 1;
    await m.el.updateComplete;
    m.el.scroller!.scrollTop = 900;
    m.el.topKey = 2;
    await m.el.updateComplete;
    expect(m.el.scroller!.scrollTop).toBe(0);
  });

  it("says where a card scrolled away is, and brings it into view", async () => {
    const rig = stubResize();
    const m = await mount(rig, ids(400));
    expect(m.built()).not.toContain("c300");
    const rect = m.el.rectOfIndex(300)!;
    expect(rect.y).toBeGreaterThan(300);
    m.el.scrollToIndex(300);
    expect(m.el.scroller!.scrollTop).toBe(75 * 100 + 100 - 300);
  });

  it("keeps the pressed card through a model update between pointerdown and pointerup", async () => {
    const rig = stubResize();
    const pressed: string[] = [];
    const m = await mount(rig, ["a", "b", "c", "d"], pressed);
    const b = m.button("b")!;
    m.set(["b", "a", "d", "c"]);
    await m.el.updateComplete;
    await m.el.scroller!.updateComplete;
    expect(m.button("b")).toBe(b);
    b.click();
    expect(pressed).toEqual(["b"]);
  });

  it("draws nothing without items, and without a layout", async () => {
    const rig = stubResize();
    const m = await mount(rig, ids(2));
    m.set([]);
    await m.el.updateComplete;
    expect(m.el.scroller).toBeNull();
    m.el.layout = null;
    m.set(ids(3));
    await m.el.updateComplete;
    expect(m.el.scroller).toBeNull();
  });
  it("holds only the window and its overscan, however far a long scroll goes, and draws a revisited card correctly", async () => {
    const rig = stubResize();
    const asked: number[] = [];
    const m = await mount(rig, ids(5000));
    const inner = m.el.itemAt!;
    m.el.itemAt = (index) => {
      asked.push(index);
      return inner(index);
    };
    await m.el.updateComplete;
    const scroller = m.el.scroller!;
    for (const top of [20000, 100000, 300000, 45000, 0]) {
      scroller.scrollTop = top;
      scroller.dispatchEvent(new Event("scroll"));
      await scroller.updateComplete;
      await m.el.updateComplete;
      // 4 columns, 300px view of 100px rows, 2 rows overscan each side: at most ~9 rows of 4.
      expect(m.el.cachedItems).toBeLessThanOrEqual(40);
    }
    // Back at the top: c0 is drawn again, correctly, after its entry was evicted.
    expect(m.built()).toContain("c0");
    expect(asked.filter((index) => index === 0).length).toBeGreaterThan(1);
  });
});
