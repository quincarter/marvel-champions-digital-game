// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { builderEvents, inner, mount, settle, stopKeys } from "../../shared/test-support.js";
import "../mc-pool-list.js";
import { gridMeasuresFor, type McPoolList } from "../McPoolList.js";
import type { PoolListModel } from "../mc-pool-list.types.js";
import type { PoolCardModel } from "../../mc-pool-cell/mc-pool-cell.types.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const card = (index: number): PoolCardModel => ({
  cardId: `c${index}`,
  picture: { src: null, missing: `Card ${index}` },
  title: `Card ${index}`,
  cost: index,
  caption: "Event",
  captionStrong: false,
  typeLine: "Event",
  note: null,
  rules: "",
  quantity: 0,
  minus: { aria: "Remove", disabled: true },
  plus: { aria: "Add", disabled: null },
  face: null,
});

const model = (over: Partial<PoolListModel> = {}): PoolListModel => ({
  view: "list",
  count: 500,
  cardAt: card,
  cardScale: 1,
  rowHeight: 104,
  thumbWidth: 60,
  desktop: false,
  empty: null,
  ...over,
});

describe("gridMeasuresFor", () => {
  it("adds columns as the list widens and a copy strip to every row", () => {
    const narrow = gridMeasuresFor(400, 100, 1, false);
    const wide = gridMeasuresFor(1200, 100, 1, false);
    expect(wide.columns).toBeGreaterThan(narrow.columns);
    expect(narrow.rowHeight).toBeGreaterThan(46 + 52);
  });
});

describe("gridMeasuresFor on a phone", () => {
  it("is two columns at every phone width, with a taller caption", () => {
    for (const width of [343, 375, 412]) {
      const phone = gridMeasuresFor(width, 100, 1, false, true);
      expect(phone.columns).toBe(2);
      expect(phone.captionHeight).toBeGreaterThan(gridMeasuresFor(width, 100, 1, false).captionHeight);
    }
  });
});

describe("mc-pool-list", () => {
  it("builds only the rows near the top of a long list, each the card:<id> stop", async () => {
    const el = await mount<McPoolList>("mc-pool-list", { model: model() });
    const keys = stopKeys(el).filter((k) => k.startsWith("card:"));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.length).toBeLessThan(20);
    expect(keys[0]).toBe("card:c0");
  });

  it("asks for a card only while it is built", async () => {
    const asked: number[] = [];
    await mount<McPoolList>("mc-pool-list", {
      model: model({
        cardAt: (i) => {
          asked.push(i);
          return card(i);
        },
      }),
    });
    expect(Math.max(...asked)).toBeLessThan(20);
  });

  it("says why there is nothing to list", async () => {
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ count: 0, empty: "No card matches." }) });
    expect(inner(el, ".empty")!.textContent).toBe("No card matches.");
  });

  it("lists cards as a grid when the model says so, and passes a cell's events on", async () => {
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "grid", count: 6 }) });
    await settle(el);
    const seen = builderEvents(el);
    el.scroller!.shadowRoot!.querySelector<HTMLElement>("mc-pool-cell")!.click();
    expect(seen).toEqual([{ type: "add", cardId: "c0" }]);
    expect(el.getAttribute("view")).toBe("grid");
  });
});

describe("mc-pool-list after its model is replaced", () => {
  const cellOf = (el: McPoolList) =>
    el.scroller!.shadowRoot!.querySelector<HTMLElement>("mc-pool-cell")! as HTMLElement & {
      model: PoolCardModel;
    };

  it("draws the built cards again for a replaced model of the same count, with no scroll", async () => {
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "grid", count: 6 }) });
    await settle(el);
    expect(cellOf(el).model.quantity).toBe(0);
    // A copy was added: same count, same ids, new model.
    el.model = model({ view: "grid", count: 6, cardAt: (i) => ({ ...card(i), quantity: 2 }) });
    await settle(el);
    expect(cellOf(el).model.quantity).toBe(2);
    // A refusal: the plus is off.
    el.model = model({
      view: "grid",
      count: 6,
      cardAt: (i) => ({ ...card(i), plus: { aria: "Add", disabled: "Deck is full" } }),
    });
    await settle(el);
    expect(cellOf(el).model.plus.disabled).toBe("Deck is full");
    // Art arrived.
    el.model = model({
      view: "grid",
      count: 6,
      cardAt: (i) => ({ ...card(i), picture: { src: `/art/${i}.png`, missing: "" } }),
    });
    await settle(el);
    expect(cellOf(el).model.picture.src).toBe("/art/0.png");
  });

  it("aims the next action at the card the new model has at that place, not the old one", async () => {
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "grid", count: 6 }) });
    await settle(el);
    // A filter leaves the same count with other cards.
    el.model = model({ view: "grid", count: 6, cardAt: (i) => card(i + 100) });
    await settle(el);
    const seen = builderEvents(el);
    cellOf(el).click();
    expect(seen).toEqual([{ type: "add", cardId: "c100" }]);
  });

  it("redraws the rows of the list view the same way", async () => {
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ count: 6 }) });
    const rowOf = () =>
      el.scroller!.shadowRoot!.querySelector("mc-pool-row")! as HTMLElement & {
        model: PoolCardModel;
      };
    expect(rowOf().model.cardId).toBe("c0");
    el.model = model({ count: 6, cardAt: (i) => card(i + 50) });
    await settle(el);
    expect(rowOf().model.cardId).toBe("c50");
  });
});

describe("mc-pool-list's measurement of its list", () => {
  /** A ResizeObserver that gives each list it watches the width the test says, and records who is still watching. */
  function observers() {
    const live = new Set<object>();
    const state = { width: 1200, callbacks: [] as (() => void)[] };
    class Observer {
      readonly #cb: () => void;
      constructor(cb: () => void) {
        this.#cb = cb;
        state.callbacks.push(cb);
      }
      observe(target: Element): void {
        if (target.localName !== "mc-windowed-list") return;
        live.add(this);
        Object.defineProperty(target, "clientWidth", { get: () => state.width, configurable: true });
        Object.defineProperty(target, "clientHeight", { value: 500, configurable: true });
      }
      disconnect(): void {
        live.delete(this);
      }
      fire(): void {
        this.#cb();
      }
    }
    vi.stubGlobal("ResizeObserver", Observer);
    return { live, state };
  }
  const columnsOf = (el: McPoolList): number => (el.scroller as unknown as McWindowedListLike).columns;
  type McWindowedListLike = HTMLElement & { columns: number };

  it("measures a list that appears after the pool was empty", async () => {
    const seen = observers();
    const el = await mount<McPoolList>("mc-pool-list", {
      model: model({ view: "grid", count: 0, empty: "Nothing." }),
    });
    expect(el.scroller).toBeNull();
    seen.state.width = 1200;
    el.model = model({ view: "grid", count: 100 });
    await settle(el);
    await settle(el);
    expect(columnsOf(el)).toBe(gridMeasuresFor(1200, 100, 1, false).columns);
  });

  it("measures the new list after results, then an empty pool, then results again, and lets the old one go", async () => {
    const seen = observers();
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "grid", count: 100 }) });
    await settle(el);
    expect(seen.live.size).toBe(1);
    el.model = model({ view: "grid", count: 0, empty: "Nothing." });
    await settle(el);
    expect(seen.live.size).toBe(0);
    seen.state.width = 420;
    el.model = model({ view: "grid", count: 100 });
    await settle(el);
    await settle(el);
    expect(seen.live.size).toBe(1);
    expect(columnsOf(el)).toBe(gridMeasuresFor(420, 100, 1, false).columns);
    // A resize of the new list reaches the layout.
    seen.state.width = 1500;
    for (const callback of seen.state.callbacks) callback();
    await settle(el);
    await settle(el);
    expect(columnsOf(el)).toBe(gridMeasuresFor(1500, 100, 1, false).columns);
  });

  it("re-arms the observer when the list element is detached and attached again", async () => {
    const seen = observers();
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "grid", count: 100 }) });
    await settle(el);
    const parent = el.parentElement!;
    el.remove();
    expect(seen.live.size).toBe(0);
    seen.state.width = 700;
    parent.append(el);
    await settle(el);
    await settle(el);
    expect(seen.live.size).toBe(1);
    expect(columnsOf(el)).toBe(gridMeasuresFor(700, 100, 1, false).columns);
  });
});

describe("mc-pool-list over the shared measured list", () => {
  /** Each windowed list gets the width and height the test says. */
  function sized(width = 1200, height = 500) {
    const state = { width, height, callbacks: [] as (() => void)[] };
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          state.callbacks.push(cb);
        }
        observe(target: Element): void {
          if (target.localName !== "mc-windowed-list") return;
          Object.defineProperty(target, "clientWidth", { get: () => state.width, configurable: true });
          Object.defineProperty(target, "clientHeight", { get: () => state.height, configurable: true });
        }
        disconnect(): void {}
      },
    );
    return {
      resize(w: number) {
        state.width = w;
        for (const cb of state.callbacks) cb();
      },
    };
  }
  const cells = (el: McPoolList) => [
    ...el.scroller!.shadowRoot!.querySelectorAll<HTMLElement & { model: PoolCardModel }>("mc-pool-cell"),
  ];
  const rows = (el: McPoolList) => [
    ...el.scroller!.shadowRoot!.querySelectorAll<HTMLElement & { model: PoolCardModel }>("mc-pool-row"),
  ];
  const after = async (el: McPoolList) => {
    await settle(el);
    await settle(el);
  };

  it("keeps a card's own cell through a model update between pointerdown and pointerup, so the press adds that card", async () => {
    sized();
    let order = [0, 1, 2, 3, 4, 5];
    const make = () => model({ view: "grid", count: 6, cardAt: (i) => card(order[i]!) });
    const el = await mount<McPoolList>("mc-pool-list", { model: make() });
    await after(el);
    const c1 = cells(el).find((cell) => cell.model.cardId === "c1")!;
    const seen = builderEvents(el);
    order = [1, 0, 3, 2, 5, 4];
    el.model = make();
    await after(el);
    expect(cells(el).find((cell) => cell.model.cardId === "c1")).toBe(c1);
    c1.click();
    expect(seen).toEqual([{ type: "add", cardId: "c1" }]);
  });

  it("follows a resize across column counts, and a view switch, with the right cards", async () => {
    const view = sized(1200);
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "grid", count: 40 }) });
    await after(el);
    const wide = gridMeasuresFor(1200, 40, 1, false).columns;
    expect(el.scroller!.columns).toBe(wide);
    view.resize(420);
    await after(el);
    expect(el.scroller!.columns).toBe(gridMeasuresFor(420, 40, 1, false).columns);
    expect(cells(el)[0]!.model.cardId).toBe("c0");
    el.model = model({ view: "list", count: 40 });
    await after(el);
    expect(el.scroller!.columns).toBe(1);
    expect(cells(el)).toHaveLength(0);
    expect(rows(el)[0]!.model.cardId).toBe("c0");
    el.model = model({ view: "grid", count: 40 });
    await after(el);
    expect(rows(el)).toHaveLength(0);
    expect(cells(el)[0]!.model.cardId).toBe("c0");
  });

  it("keeps a valid window when a filter shrinks a pool that is scrolled deep", async () => {
    sized(1200);
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "list", count: 3000 }) });
    await after(el);
    el.scroller!.scrollTop = 100000;
    el.scroller!.dispatchEvent(new Event("scroll"));
    await after(el);
    expect(rows(el)[0]!.model.cardId).not.toBe("c0");
    el.model = model({ view: "list", count: 4, cardAt: (i) => card(i + 7) });
    await after(el);
    expect(rows(el).map((row) => row.model.cardId)).toEqual(["c7", "c8", "c9", "c10"]);
  });

  it("answers for a card that is not built, and brings it into view for the pad", async () => {
    sized(1200);
    const el = await mount<McPoolList>("mc-pool-list", { model: model({ view: "list", count: 3000 }) });
    await after(el);
    expect(rows(el).some((row) => row.model.cardId === "c2000")).toBe(false);
    const rect = el.rectOfIndex(2000)!;
    expect(rect.y).toBeGreaterThan(1000);
    el.scrollToIndex(2000);
    el.scroller!.dispatchEvent(new Event("scroll"));
    await after(el);
    expect(rows(el).some((row) => row.model.cardId === "c2000")).toBe(true);
  });
});
