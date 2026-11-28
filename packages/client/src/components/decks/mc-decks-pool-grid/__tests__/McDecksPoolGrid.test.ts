// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-decks-pool-grid.js";
import { poolGridGeometry, POOL_GRID_GAP } from "../../../../view/deck-pool-grid.js";
import type { McDecksPoolGrid } from "../McDecksPoolGrid.js";
import type { DecksPoolCard } from "../../decks.types.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const card = (index: number, quantity = 0): DecksPoolCard => ({
  cardId: `c${index}`,
  picture: { src: null },
  title: `Card ${index}`,
  cost: null,
  caption: "Event",
  quantity,
  shown: false,
});

type ListLike = HTMLElement & {
  columns: number;
  rowHeight: number;
  rowGap: number;
  scrollTop: number;
  rectOfIndex(index: number): { x: number; y: number; width: number; height: number };
};

/** A ResizeObserver that gives each windowed list the size the test says; `resize` plays an observer callback. */
function layout(initial = { width: 640, height: 500 }) {
  const size = { ...initial };
  const callbacks: (() => void)[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: () => void) {
        callbacks.push(cb);
      }
      observe(target: Element) {
        if (target.localName !== "mc-windowed-list") return;
        Object.defineProperty(target, "clientWidth", { get: () => size.width, configurable: true });
        Object.defineProperty(target, "clientHeight", { get: () => size.height, configurable: true });
      }
      disconnect() {}
    },
  );
  return {
    resize(width: number, height = size.height) {
      size.width = width;
      size.height = height;
      for (const cb of callbacks) cb();
    },
  };
}

async function mount(over: Partial<McDecksPoolGrid> = {}) {
  const grid = document.createElement("mc-decks-pool-grid") as McDecksPoolGrid;
  Object.assign(grid, { count: 500, cardAt: card, ...over });
  document.body.append(grid);
  await grid.updateComplete;
  await grid.updateComplete;
  return grid;
}
const listOf = (grid: McDecksPoolGrid) => grid.shadowRoot!.querySelector("mc-windowed-list") as unknown as ListLike;
const cellsOf = (grid: McDecksPoolGrid) =>
  listOf(grid).shadowRoot!.querySelectorAll<HTMLElement & { copies: number; cardId: string }>("mc-pool-card");

describe("mc-decks-pool-grid", () => {
  it("is built on the one windowed list: it draws only the cards of its window, in columns from its width", async () => {
    layout();
    const grid = await mount();
    expect(grid.shadowRoot!.querySelectorAll("mc-windowed-list")).toHaveLength(1);
    const cells = cellsOf(grid);
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.length).toBeLessThan(100);
    const geometry = poolGridGeometry(640, 500, false, 1);
    expect(grid.geometry!.columns).toBe(geometry.columns);
    expect(listOf(grid).columns).toBe(geometry.columns);
    expect(listOf(grid).rowHeight).toBe(geometry.cellHeight + POOL_GRID_GAP);
  });

  it("raises a card press with the card id", async () => {
    layout();
    const grid = await mount({ count: 3 });
    const seen: unknown[] = [];
    grid.addEventListener("mc-decks", (event) => seen.push((event as CustomEvent).detail));
    cellsOf(grid)[0]!.dispatchEvent(
      new CustomEvent("mc-pressed", { detail: { action: "c0" }, bubbles: true, composed: true }),
    );
    expect(seen).toEqual([{ type: "card", cardId: "c0", via: "press" }]);
  });

  it("follows a resize with new columns, and reports the cell rects from the same geometry the cells are drawn in", async () => {
    const view = layout();
    const grid = await mount();
    const narrow = grid.geometry!.columns;
    view.resize(1400);
    await grid.updateComplete;
    await grid.updateComplete;
    const wide = poolGridGeometry(1400, 500, false, 1);
    expect(wide.columns).toBeGreaterThan(narrow);
    expect(listOf(grid).columns).toBe(wide.columns);
    const rect = listOf(grid).rectOfIndex(wide.columns + 1);
    expect(rect.height).toBe(wide.cellHeight);
    expect(rect.y).toBeCloseTo(wide.cellHeight + POOL_GRID_GAP, 5);
    expect(grid.cellRect(wide.columns + 1).y).toBeCloseTo(rect.y, 5);
  });

  it("draws the built cards again when the cards change under the same count (a copy added, same ids)", async () => {
    layout();
    const grid = await mount({ count: 12 });
    expect(cellsOf(grid)[0]!.copies).toBe(0);
    grid.cardAt = (index) => card(index, 2);
    await grid.updateComplete;
    await grid.updateComplete;
    expect(cellsOf(grid)[0]!.copies).toBe(2);
    grid.cardAt = (index) => card(index + 40);
    await grid.updateComplete;
    await grid.updateComplete;
    expect(cellsOf(grid)[0]!.cardId).toBe("c40");
    grid.version = "other-language";
    await grid.updateComplete;
    expect(cellsOf(grid)).toHaveLength(12);
  });

  it("goes back to the top for a new topKey, and clamps a deep scroll when the list shrinks", async () => {
    layout();
    const grid = await mount({ count: 2000, topKey: 1 });
    listOf(grid).scrollTop = 40000;
    listOf(grid).dispatchEvent(new Event("scroll"));
    await grid.updateComplete;
    grid.topKey = 2;
    grid.count = 6;
    await grid.updateComplete;
    await grid.updateComplete;
    expect(listOf(grid).scrollTop).toBe(0);
    expect(cellsOf(grid)).toHaveLength(6);
    expect(cellsOf(grid)[0]!.cardId).toBe("c0");
  });

  it("scrolls a card that is not drawn yet into view", async () => {
    layout();
    const grid = await mount();
    grid.scrollToIndex(400);
    expect(listOf(grid).scrollTop).toBeGreaterThan(0);
  });

  it("draws nothing for an empty pool", async () => {
    layout();
    const grid = await mount({ count: 0 });
    expect(grid.shadowRoot!.querySelector("mc-windowed-list")).toBeNull();
  });
});
