import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "../helpers.js";
import { villainDebugRect } from "../overlay-helpers.js";
import { trackErrors } from "../wave6-helpers-a.js";
import { findVisibleText, type Rect } from "../wave6-helpers-b.js";
import { openChoice, picked, reach, swipeOnto, tap, tileRects } from "./collapsed-choice.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * "Order the players" (Assault on NORAD) in the collapsed villain phase: every seat is a tile answered where it stands.
 * Each layout's own spec calls this with its id.
 */

const SIZES = [
  { width: 375, height: 667 },
  { width: 412, height: 720 },
];

const seats = async (page: Page): Promise<Rect[]> =>
  (await tileRects(page)).filter(([key]) => /^option:p\d/.test(key)).map(([, rect]) => rect);

const control = async (page: Page, name: string): Promise<Rect> =>
  (await tileRects(page)).find(([key]) => key === name)![1];

const says = (page: Page, words: string) =>
  waitFor(async () => (await findVisibleText(page, words))[0] ?? null, `the words "${words}"`, 15_000);

export function collapsedOrderSpec(layout: string): void {
  for (const size of SIZES) {
    for (const heroes of [2, 4]) {
      test.describe(`ordering ${heroes} players at ${size.width}x${size.height}`, () => {
        test.use({ viewport: size });

        test("every seat is picked without expanding, and unpicks", async ({ page }) => {
          test.setTimeout(180_000);
          const errors = trackErrors(page);
          await keepLayoutIn(page, layout);
          await reach(page, `order-players&heroes=${heroes}`);
          await waitFor(async () => ((await seats(page)).length === heroes ? true : null), "a tile a seat", 15_000);
          await says(page, "Each player resolves Assault on NORAD");
          await says(page, `PICK ${heroes} PLAYERS IN ORDER`);
          const dock = (await villainDebugRect(page, "decisionDockRect"))!;
          const confirm = await control(page, "confirm");
          for (const rect of await seats(page)) {
            expect(rect.height).toBeGreaterThanOrEqual(44);
            expect(rect.y).toBeGreaterThanOrEqual(dock.y);
            expect(rect.y + rect.height).toBeLessThanOrEqual(confirm.y);
          }
          const views = (await tileRects(page)).filter(([key]) => key.startsWith("option:view-table:"));
          expect(views).toHaveLength(heroes);

          const before = await openChoice(page);
          await swipeOnto(page, (await seats(page))[0]!);
          expect(await picked(page), "the swipe picked nothing").toEqual([]);

          await tap(page, (await seats(page))[0]!);
          await says(page, `PICK ${heroes - 1} MORE`);
          expect(await picked(page)).toHaveLength(1);
          await tap(page, (await seats(page))[0]!);
          expect(await picked(page), "a second tap unpicks").toEqual([]);
          for (let seat = 0; seat < heroes; seat++) await tap(page, (await seats(page))[seat]!);
          expect(await picked(page)).toHaveLength(heroes);
          await says(page, ", THEN ");

          // Turned on its side and back, the picks and the question stand.
          await page.setViewportSize({ width: size.height, height: size.width });
          await settle(page);
          await page.setViewportSize(size);
          await settle(page);
          await waitFor(async () => ((await seats(page)).length === heroes ? true : null), "the tiles again", 15_000);
          expect(await picked(page)).toHaveLength(heroes);

          await tap(page, await control(page, "confirm"));
          await waitFor(async () => ((await openChoice(page)) !== before ? true : null), "the order answered", 15_000);
          expect(errors).toEqual([]);
        });
      });
    }
  }
}
