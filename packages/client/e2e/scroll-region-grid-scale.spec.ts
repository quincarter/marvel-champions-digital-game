import { expect, test } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The Matchups grid's scrolling under a scaled DOM layer (Phaser fits it to the canvas): moving the cursor reveals its cell
 * fully, clear of the pinned names, and Page moves by the rows a page really holds, all through the shared scale-aware
 * scroll geometry (`dom/scroll-geometry.ts`).
 */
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
      page(direction: 1 | -1): void;
    };
    const grid = (window as unknown as { __grid: Grid }).__grid;
    grid.style.transformOrigin = "0 0";
    grid.style.transform = "scale(0.7)";
    const frame = (): Promise<unknown> => new Promise((resolve) => requestAnimationFrame(resolve));
    const settle = async (): Promise<void> => {
      await grid.updateComplete;
      await frame();
      await frame();
    };
    const corner = grid.renderRoot.querySelector(".corner") as HTMLElement;
    const clear = (): boolean => {
      const box = grid.scroller.getBoundingClientRect();
      const cell = grid.cursorCell!.getBoundingClientRect();
      const pinned = corner.getBoundingClientRect();
      return (
        cell.top >= box.top + pinned.height - 1 &&
        cell.bottom <= box.bottom + 1 &&
        cell.left >= box.left + pinned.width - 1 &&
        cell.right <= box.right + 1
      );
    };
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
    return {
      rows,
      overflows: grid.scroller.scrollHeight > grid.scroller.clientHeight,
      expectedRows,
      afterPage,
      endClear: clear(),
      endTop: grid.scroller.scrollTop,
    };
  });
  expect(result.afterPage, "Page moves by the rows a page holds in layout pixels").toBe(
    Math.min(result.rows - 1, result.expectedRows),
  );
  expect(result.endClear, "the last row's cell is fully visible, clear of the pinned names").toBe(true);
  if (result.overflows) expect(result.endTop, "End panned the grid").toBeGreaterThan(0);
});
