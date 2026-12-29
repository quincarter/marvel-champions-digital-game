import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors } from "../../helpers.js";
import { focusedKey, openGame } from "./helpers.js";

/** The hand on a fanned table (#659): one card at a time stands up, the mouse's or else the one focus has moved to. */

const lifted = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { handLifted(): readonly string[] } }).__mcBoardDebug.handLifted(),
  );

test("the turn's first card is ringed where it lies, and lifts once the player moves", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const first = await focusedKey(page);
  expect(first).toMatch(/^card:/);
  expect(await lifted(page)).toEqual([]);

  await page.keyboard.press("ArrowRight");
  await settle(page, { quietMs: 300, maxMs: 2000 });
  const next = await focusedKey(page);
  expect(next).not.toBe(first);
  expect(await lifted(page)).toEqual([next.slice("card:".length)]);

  // The mouse's card takes over from it, and a mouse that shakes on the spot keeps the same card up.
  const under = await page.evaluate((key) => {
    const debug = (
      window as unknown as {
        __mcBoardDebug: { allFocusRects(): [string, { x: number; y: number; width: number; height: number }][] };
      }
    ).__mcBoardDebug;
    return debug.allFocusRects().find(([stop]) => stop === key)![1];
  }, first);
  const [x, y] = [under.x + 14, under.y + under.height / 2];
  const seen = new Set<string>();
  for (let i = 0; i < 8; i++) {
    await page.mouse.move(x + (i % 2), y);
    await page.waitForTimeout(60);
    seen.add((await lifted(page)).join());
  }
  expect([...seen]).toEqual([first.slice("card:".length)]);

  // And the keys take it back from a mouse left lying there, until it moves again.
  await page.keyboard.press("ArrowRight");
  await settle(page, { quietMs: 300, maxMs: 2000 });
  const stepped = await focusedKey(page);
  expect(stepped).not.toBe(first);
  expect(await lifted(page)).toEqual([stepped.slice("card:".length)]);
  await page.mouse.move(x + 3, y);
  await expect.poll(() => lifted(page)).toEqual([first.slice("card:".length)]);
  expect(errors).toEqual([]);
});
