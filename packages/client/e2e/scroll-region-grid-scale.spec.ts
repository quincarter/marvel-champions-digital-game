import { expect, test } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The Matchups grid's scrolling under a scaled DOM layer (Phaser fits it to the canvas): moving the cursor reveals its cell
 * fully, clear of the pinned names, and Page moves by the rows a page really holds, all through the shared scale-aware
 * scroll geometry (`dom/scroll-geometry.ts`).
 */
// Headless Chromium hides scrollbars (`--hide-scrollbars`), which would hide the very strip this spec is about.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

test("the Matchups grid reveals its cursor cell clear of the pinned names and pages by layout rows at scale 0.7", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page, "screen=stats&fixture=demo&tab=matchups&unlock=all", { landing: "PlayerStats" });
  const found = (): Promise<boolean> =>
    page.evaluate(() => {
      const find = (root: ParentNode, selector: string): Element | null => {
        const direct = root.querySelector(selector);
        if (direct) return direct;
        for (const el of root.querySelectorAll("*")) {
          const inner = el.shadowRoot ? find(el.shadowRoot, selector) : null;
          if (inner) return inner;
        }
        return null;
      };
      (window as unknown as { __grid?: Element | null }).__grid = find(document, "mc-stats-matchup-grid");
      return (window as unknown as { __grid?: Element | null }).__grid !== null;
    });
  await waitFor(async () => ((await found()) ? true : null), "the grid", 30_000);

  const result = await page.evaluate(async () => {
    type Grid = HTMLElement & {
      renderRoot: ShadowRoot;
      scroller: HTMLElement;
      cursorCell: HTMLElement | null;
      cursor: { row: number; column: number };
      grid: { rows: unknown[]; columns: unknown[] } | null;
      updateComplete: Promise<unknown>;
      edge(which: "home" | "end"): void;
      step(direction: "up" | "down" | "left" | "right"): boolean;
      page(direction: 1 | -1): void;
    };
    const grid = (window as unknown as { __grid: Grid }).__grid;
    grid.style.transformOrigin = "0 0";
    grid.style.transform = "scale(0.7)";
    // A classic scrollbar on both axes, whatever the platform default (a thin or overlay one would hide the bug): the strip
    // is outside the scrollport, and a cell that ends in it is clipped.
    const style = document.createElement("style");
    style.textContent =
      ".scroller{scrollbar-width:auto !important}.scroller::-webkit-scrollbar{width:16px;height:16px}";
    grid.renderRoot.append(style);
    const frame = (): Promise<unknown> => new Promise((resolve) => requestAnimationFrame(resolve));
    const settle = async (): Promise<void> => {
      await grid.updateComplete;
      await frame();
      await frame();
    };
    const corner = grid.renderRoot.querySelector(".corner") as HTMLElement;
    // Visible means inside the scrollport (client edges, scaled), clear of the pinned names: never the outer box, which
    // includes the scrollbar strip.
    const clear = (): boolean => {
      const box = grid.scroller.getBoundingClientRect();
      const scale = box.width / grid.scroller.offsetWidth;
      const left = box.left + grid.scroller.clientLeft * scale;
      const top = box.top + grid.scroller.clientTop * scale;
      const right = left + grid.scroller.clientWidth * scale;
      const bottom = top + grid.scroller.clientHeight * scale;
      const cell = grid.cursorCell!.getBoundingClientRect();
      const pinned = corner.getBoundingClientRect();
      return (
        cell.top >= top + pinned.height - 1 &&
        cell.bottom <= bottom + 1 &&
        cell.left >= left + pinned.width - 1 &&
        cell.right <= right + 1
      );
    };
    const bar = grid.scroller.offsetWidth - grid.scroller.clientWidth - 2 * grid.scroller.clientLeft;
    const rows = grid.grid!.rows.length;
    grid.edge("home");
    await settle();
    const cellH = grid.cursorCell!.offsetHeight || 40;
    const expectedRows = Math.max(
      1,
      Math.floor((grid.scroller.clientHeight - corner.offsetHeight) / Math.max(1, cellH)) - 1,
    );
    grid.page(1);
    await settle();
    const afterPage = grid.cursor.row;
    grid.edge("end");
    await settle();
    const endClear = clear();
    // Along the last row to the last column: the sideways reveal against the scrollport too.
    let along = 0;
    while (grid.step("right") && along++ < 50) {
      await settle();
      if (!clear()) break;
    }
    await settle();
    return {
      bar,
      cornerClear: clear(),
      overflowsX: grid.scroller.scrollWidth > grid.scroller.clientWidth,
      endLeft: grid.scroller.scrollLeft,
      rows,
      overflows: grid.scroller.scrollHeight > grid.scroller.clientHeight,
      expectedRows,
      afterPage,
      endClear,
      endTop: grid.scroller.scrollTop,
    };
  });
  expect(result.bar, "the forced classic scrollbar takes space").toBeGreaterThan(8);
  expect(result.afterPage, "Page moves by the rows a page holds in layout pixels").toBe(
    Math.min(result.rows - 1, result.expectedRows),
  );
  expect(result.endClear, "the last row's cell is fully visible, clear of the pinned names").toBe(true);
  expect(result.cornerClear, "the last row and column cell is fully inside the scrollport").toBe(true);
  if (result.overflowsX) expect(result.endLeft, "the grid panned sideways to the last column").toBeGreaterThan(0);
  if (result.overflows) expect(result.endTop, "End panned the grid").toBeGreaterThan(0);
});
