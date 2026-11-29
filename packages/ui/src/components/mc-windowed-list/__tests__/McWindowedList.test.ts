import { html } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-windowed-list";
import "../../mc-button/mc-button";
import { clampScroll, windowOf } from "../McWindowedList";
import type { SizeDetail, WindowDetail } from "../mc-windowed-list.types";

afterEach(() => document.body.replaceChildren());

async function list(count: number, columns = 1) {
  const el = document.createElement("mc-windowed-list");
  Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
  el.count = count;
  el.rowHeight = 100;
  el.columns = columns;
  el.renderItem = (index) => html`<i data-i=${index}></i>`;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const built = (el: HTMLElement): number[] =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-i]")].map((i) => Number(i.dataset.i));

describe("windowOf", () => {
  it("builds the viewport plus two rows each side, and nothing for no rows", () => {
    expect(windowOf(100, 1000, 300, 0)).toEqual({ start: 0, end: 5 });
    expect(windowOf(100, 1000, 300, 5000)).toEqual({ start: 48, end: 55 });
    expect(windowOf(100, 3, 300, 0)).toEqual({ start: 0, end: 3 });
    expect(windowOf(100, 0, 300, 0)).toEqual({ start: 0, end: 0 });
  });
  it("clamps a scroll offset to the content, so a shrunk list keeps its last rows", () => {
    expect(clampScroll(100, 3, 300, 5000)).toBe(0);
    expect(clampScroll(100, 10, 300, 5000)).toBe(700);
    expect(windowOf(100, 10, 300, 5000)).toEqual({ start: 5, end: 10 });
  });
});

describe("mc-windowed-list", () => {
  it("builds only the items near the viewport, in a space as tall as every row", async () => {
    const el = await list(1000);
    expect(built(el)).toEqual([0, 1, 2, 3, 4]);
    expect(el.shadowRoot!.querySelector<HTMLElement>(".space")!.style.height).toBe("100000px");
  });

  it("puts `columns` items on a row and rows from the item count", async () => {
    const el = await list(10, 4);
    expect(el.rows).toBe(3);
    expect(built(el)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("builds the new rows after a scroll and says so with mc-window", async () => {
    const el = await list(1000);
    const told: WindowDetail[] = [];
    el.addEventListener("mc-window", (e) => told.push(e.detail));
    el.scrollTop = 5000;
    el.dispatchEvent(new Event("scroll"));
    await el.updateComplete;
    expect(built(el)[0]).toBe(48);
    expect(told.at(-1)).toEqual({ start: 48, end: 55 });
  });

  it("scrolls an item into view and goes back to the top", async () => {
    const el = await list(1000);
    el.scrollToIndex(20);
    expect(el.scrollTop).toBe(2100 - 300);
    el.resetScroll();
    expect(el.scrollTop).toBe(0);
  });

  it("draws the built items again when its version changes, though count, geometry and renderItem are the same", async () => {
    const el = document.createElement("mc-windowed-list");
    Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
    let label = "old";
    el.count = 5;
    el.rowHeight = 100;
    // One stable function that reads the owner's state, as a parent's item closure does.
    el.renderItem = (index) => html`<i data-i=${index}>${label}</i>`;
    el.version = 1;
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("i")!.textContent).toBe("old");
    label = "new";
    el.version = 2;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("i")!.textContent).toBe("new");
  });

  it("keeps the rows apart by row-height and the items row-height minus row-gap tall", async () => {
    const el = document.createElement("mc-windowed-list");
    Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
    Object.defineProperty(el, "clientWidth", { value: 400, configurable: true });
    el.count = 6;
    el.columns = 2;
    el.columnGap = 10;
    el.rowHeight = 100;
    el.rowGap = 12;
    el.renderItem = (index) => html`<i data-i=${index}></i>`;
    document.body.append(el);
    await el.updateComplete;
    const cells = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".cell")];
    expect(cells[2]!.style.top).toBe("100px");
    expect(cells[2]!.style.height).toBe("88px");
    expect(el.rectOfIndex(3).height).toBe(88);
    expect(el.shadowRoot!.querySelector<HTMLElement>(".space")!.style.height).toBe("300px");
  });

  it("owns its one observer, attached while it is in the page, and tells the parent its size", async () => {
    const watching = new Set<object>();
    let callback: () => void = () => undefined;
    let width = 500;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          callback = cb;
        }
        observe() {
          watching.add(this);
        }
        disconnect() {
          watching.delete(this);
        }
      },
    );
    try {
      const el = document.createElement("mc-windowed-list");
      Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
      Object.defineProperty(el, "clientWidth", { get: () => width, configurable: true });
      el.count = 3;
      el.rowHeight = 100;
      el.renderItem = (index) => html`<i data-i=${index}></i>`;
      const told: SizeDetail[] = [];
      el.addEventListener("mc-size", (e) => told.push(e.detail));
      document.body.append(el);
      await el.updateComplete;
      expect(watching.size).toBe(1);
      expect(told.at(-1)).toEqual({ width: 500, height: 300 });
      width = 800;
      callback();
      await el.updateComplete;
      expect(told.at(-1)).toEqual({ width: 800, height: 300 });
      el.remove();
      expect(watching.size).toBe(0);
      width = 640;
      document.body.append(el);
      await el.updateComplete;
      expect(watching.size).toBe(1);
      expect(told.at(-1)).toEqual({ width: 640, height: 300 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("keeps a valid window when a filter shrinks a deeply scrolled list, before any scroll event", async () => {
    const el = await list(1000);
    el.scrollTop = 50000;
    el.dispatchEvent(new Event("scroll"));
    await el.updateComplete;
    const told: WindowDetail[] = [];
    el.addEventListener("mc-window", (e) => told.push(e.detail));
    el.count = 4;
    await el.updateComplete;
    expect(built(el)).toEqual([0, 1, 2, 3]);
    expect(el.window).toEqual({ start: 0, end: 4 });
    expect(told.at(-1)).toEqual({ start: 0, end: 4 });
  });

  it("keys each item by itemKey, so a press that began on a card still reaches that card after a reorder", async () => {
    const el = document.createElement("mc-windowed-list");
    Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
    Object.defineProperty(el, "clientWidth", { value: 400, configurable: true });
    let ids = ["a", "b", "c", "d"];
    const pressed: string[] = [];
    el.count = 4;
    el.rowHeight = 100;
    el.columns = 2;
    el.itemKey = (index) => ids[index];
    el.renderItem = (index) => {
      const id = ids[index]!;
      return html`<button data-id=${id} @click=${() => pressed.push(id)}>${id}</button>`;
    };
    el.version = ids;
    document.body.append(el);
    await el.updateComplete;
    const b = el.shadowRoot!.querySelector<HTMLButtonElement>('[data-id="b"]')!;
    // A model update between pointerdown and pointerup: b and a swap places within the row.
    ids = ["b", "a", "c", "d"];
    el.version = ids;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('[data-id="b"]')).toBe(b);
    b.click();
    expect(pressed).toEqual(["b"]);
  });
  it("keeps a card's element when it changes row, as a resize to fewer columns does, and a press on it still reaches it", async () => {
    const el = document.createElement("mc-windowed-list");
    Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
    Object.defineProperty(el, "clientWidth", { value: 400, configurable: true });
    const ids = ["a", "b", "c", "d", "e", "f"];
    const pressed: string[] = [];
    el.count = 6;
    el.rowHeight = 100;
    el.columns = 3;
    el.itemKey = (index) => ids[index];
    el.renderItem = (index) =>
      html`<button data-id=${ids[index]} @click=${() => pressed.push(ids[index]!)}>${ids[index]}</button>`;
    document.body.append(el);
    await el.updateComplete;
    const cellOf = (id: string) => el.shadowRoot!.querySelector<HTMLElement>(`[data-id="${id}"]`)!.parentElement!;
    const d = el.shadowRoot!.querySelector<HTMLButtonElement>('[data-id="d"]')!;
    expect(cellOf("d").style.top).toBe("100px");
    // Pointerdown on d, then a resize drops the grid to two columns: d moves from row 1 to row 1 (index 3 of 2 columns),
    // and e and f change rows too. The same element is placed again, not rebuilt.
    el.columns = 2;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('[data-id="d"]')).toBe(d);
    expect(cellOf("d").style.top).toBe("100px");
    expect(cellOf("e").style.top).toBe("200px");
    el.columns = 1;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('[data-id="d"]')).toBe(d);
    expect(cellOf("d").style.top).toBe("300px");
    d.click();
    expect(pressed).toEqual(["d"]);
  });
});

describe("a press through the real activation path while the list changes under it", () => {
  const at = { bubbles: true, composed: true, clientX: 10, clientY: 10, pointerId: 1, button: 0 };
  const down = (el: Element) => el.dispatchEvent(new PointerEvent("pointerdown", at));
  const up = (el: Element) => el.dispatchEvent(new PointerEvent("pointerup", at));

  async function pressList(ids: string[], columns = 3) {
    const el = document.createElement("mc-windowed-list");
    Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
    Object.defineProperty(el, "clientWidth", { value: 400, configurable: true });
    const state = { ids };
    const pressed: string[] = [];
    el.count = ids.length;
    el.rowHeight = 100;
    el.columns = columns;
    el.itemKey = (index) => state.ids[index];
    el.renderItem = (index) => {
      const id = state.ids[index]!;
      return html`<mc-button data-id=${id} label=${id} @mc-press=${() => pressed.push(id)}></mc-button>`;
    };
    el.version = state.ids;
    document.body.append(el);
    await el.updateComplete;
    const button = (id: string) => el.shadowRoot!.querySelector<HTMLElement>(`[data-id="${id}"]`);
    const set = async (next: string[]) => {
      state.ids = next;
      el.count = next.length;
      el.version = next;
      await el.updateComplete;
    };
    return { el, pressed, button, set };
  }

  it("fires the pressed card's action once when a column-count change moves it to another row between down and up", async () => {
    const list = await pressList(["a", "b", "c", "d", "e", "f"]);
    const d = list.button("d")!;
    down(d);
    list.el.columns = 1;
    await list.el.updateComplete;
    expect(list.button("d")).toBe(d);
    up(d);
    expect(list.pressed).toEqual(["d"]);
  });

  it("fires the pressed card's action once, not another card's, when a reorder moves it across rows", async () => {
    const list = await pressList(["a", "b", "c", "d", "e", "f"]);
    const b = list.button("b")!;
    down(b);
    await list.set(["d", "e", "f", "a", "b", "c"]);
    expect(list.button("b")).toBe(b);
    up(b);
    expect(list.pressed).toEqual(["b"]);
  });

  it("cancels a press whose card was removed mid-press: the lift over whatever is there now fires nothing", async () => {
    const list = await pressList(["a", "b", "c", "d", "e", "f"]);
    down(list.button("d")!);
    await list.set(["a", "b", "c", "e", "f"]);
    expect(list.button("d")).toBeNull();
    // The finger lifts over the card now under it.
    up(list.button("e")!);
    expect(list.pressed).toEqual([]);
  });

  it("still takes the next valid press after a cancelled one", async () => {
    const list = await pressList(["a", "b", "c", "d", "e", "f"]);
    down(list.button("d")!);
    await list.set(["a", "b", "c", "e", "f"]);
    up(list.button("e")!);
    const e = list.button("e")!;
    down(e);
    up(e);
    expect(list.pressed).toEqual(["e"]);
  });
});
