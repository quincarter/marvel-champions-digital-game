import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "../helpers.js";
import { trackErrors } from "../wave6-helpers-a.js";
import { findVisibleText, type Rect } from "../wave6-helpers-b.js";
import { openChoice, picked, reach, swipeOnto, tap, tileRects } from "./collapsed-choice.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * "Order the players" (Assault on NORAD) asked in the collapsed villain phase of a game played to it: every seat is
 * picked on its hero card over the table (#659), with no Expand. Each layout's own spec calls this with its id.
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

const landed = (page: Page) =>
  waitFor(
    () =>
      page.evaluate(() =>
        (window as unknown as { __mcChoiceDebug?: { playersLanded(): boolean } }).__mcChoiceDebug?.playersLanded(),
      ),
    "every hero card in its place",
    30_000,
  );

/** The height of the villain phase's dock, 0 with none. */
const dockHeight = (page: Page) =>
  page.evaluate(() => {
    const board = (
      window as unknown as { __mcGame: { scene: { getScene(key: string): unknown } } }
    ).__mcGame.scene.getScene("Board") as { villainDockRects(): { panel: Rect | null } | null };
    return Math.round(board.villainDockRects()?.panel?.height ?? 0);
  });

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
          await waitFor(async () => ((await seats(page)).length === heroes ? true : null), "a card a seat", 30_000);
          await says(page, "Each player resolves Assault on NORAD");
          await says(page, `Pick ${heroes} players in order`);
          // The cards wait for the villain phase's band, then fly: none takes a press before it lands.
          await landed(page);
          for (const rect of await seats(page)) {
            expect(rect.height).toBeGreaterThanOrEqual(44);
          }
          const views = (await tileRects(page)).filter(([key]) => key.startsWith("option:view-table:"));
          expect(views).toHaveLength(heroes);

          const before = await openChoice(page);
          await swipeOnto(page, (await seats(page))[0]!);
          expect(await picked(page), "the swipe picked nothing").toEqual([]);

          await tap(page, (await seats(page))[0]!);
          await says(page, `Pick ${heroes - 1} more`);
          expect(await picked(page)).toHaveLength(1);
          await tap(page, (await seats(page))[0]!);
          expect(await picked(page), "a second tap unpicks").toEqual([]);
          for (let seat = 0; seat < heroes; seat++) await tap(page, (await seats(page))[seat]!);
          expect(await picked(page)).toHaveLength(heroes);
          // The button says who goes first.
          await says(page, heroes === 2 ? ", THEN " : ", +2");

          // Turned on its side and back, the picks and the question stand, and the dock is the new screen's own.
          const upright = await dockHeight(page);
          await page.setViewportSize({ width: size.height, height: size.width });
          await settle(page);
          await waitFor(async () => ((await dockHeight(page)) < upright / 1.5 ? true : null), "a low dock", 10_000);
          await page.setViewportSize(size);
          await settle(page);
          await waitFor(async () => ((await dockHeight(page)) === upright ? true : null), "the dock again", 10_000);
          await waitFor(async () => ((await seats(page)).length === heroes ? true : null), "the cards again", 15_000);
          expect(await picked(page)).toHaveLength(heroes);
          await landed(page);

          const confirm = await control(page, "confirm");
          for (const rect of await seats(page)) expect(rect.y + rect.height).toBeLessThanOrEqual(confirm.y);
          await tap(page, confirm);
          await waitFor(async () => ((await openChoice(page)) !== before ? true : null), "the order answered", 15_000);
          expect(errors).toEqual([]);
        });
      });
    }
  }
}
