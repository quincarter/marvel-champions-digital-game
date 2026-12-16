import { expect, test, type Page } from "@playwright/test";
import { settle, zoneRect } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { hook, type Rect } from "./wave6-helpers-b.js";
import { openTitle, shot, startFixture } from "./wave7-screens-helpers.js";

/**
 * Issue #1519 (suggested on Discord by kitkat): with many allies and supports in play, ready ones scroll off the play
 * area and get forgotten. Each scroll chevron now counts the ready cards out of view past its edge ("4 › ready"),
 * leaves exhausted ones out, follows the scroll, and says the count to a screen reader.
 */

const board = <T>(page: Page, method: string, ...args: unknown[]): Promise<T | null> =>
  hook<T>(page, "__mcBoardDebug", method, ...args);
const readyOf = async (page: Page): Promise<{ left: number; right: number }> =>
  (await board<{ left: number; right: number }>(page, "playAreaReady"))!;
const scrollOf = async (page: Page): Promise<{ scrollX: number; maxScroll: number }> =>
  (await board<{ scrollX: number; maxScroll: number }>(page, "playAreaScroll"))!;
/** The padded cards wholly in view, by pad index (a card cut by an edge has a sliced rect narrower than a whole one). */
const wholeInView = async (page: Page): Promise<Set<number>> => {
  const all = (await board<[string, Rect][]>(page, "allFocusRects")) ?? [];
  const pads = all.flatMap(([key, rect]): [number, Rect][] => {
    const match = /^card:padp-(\d+)$/.exec(key);
    return match ? [[Number(match[1]), rect]] : [];
  });
  const widest = Math.max(...pads.map(([, rect]) => rect.width));
  return new Set(pads.filter(([, rect]) => rect.width >= widest - 1).map(([at]) => at));
};
const spoken = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector('[data-live-status="play-area-ready"]')?.textContent ?? null);

test("issue #1519: the play area's scroll chevrons count the ready cards out of view", async ({ page }) => {
  test.setTimeout(180_000);
  await installWave6Helpers(page);
  await openTitle(page);
  await startFixture(page, "dev-qa-screens-game.ts", "startScreensQaGame", "restricted");
  const zone = (await zoneRect(page, "playArea"))!;

  // A row that fits counts nothing.
  await board(page, "setBoardPad", { playArea: 3 });
  await settle(page);
  expect(await readyOf(page)).toEqual({ left: 0, right: 0 });

  // Thirteen cards, two of them exhausted and out of view at the end of the row.
  const exhausted = [11, 12];
  await board(page, "setBoardPad", { playArea: 13, playAreaExhausted: exhausted });
  await settle(page);
  expect((await scrollOf(page)).scrollX).toBe(0);
  const shown = await wholeInView(page);
  const hidden = Array.from({ length: 13 }, (_unused, at) => at).filter((at) => !shown.has(at));
  const readyHidden = hidden.filter((at) => !exhausted.includes(at)).length;
  expect(readyHidden, "some ready cards start out of view").toBeGreaterThan(0);
  expect(await readyOf(page), "exhausted cards out of view are not counted").toEqual({ left: 0, right: readyHidden });
  await expect.poll(() => spoken(page)).toBe(`${readyHidden} ready cards out of view to the right.`);
  await shot(page, "play-area-ready-count-start");

  // Readying one of the two exhausted cards adds it to the count.
  await board(page, "setBoardPad", { playArea: 13, playAreaExhausted: [12] });
  await settle(page);
  expect((await readyOf(page)).right).toBe(readyHidden + 1);

  // Scrolled to the end, the count moves to the left chevron.
  await page.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2);
  await page.mouse.wheel(0, 5000);
  await settle(page);
  const end = await scrollOf(page);
  expect(end.scrollX).toBe(end.maxScroll);
  const shownAtEnd = await wholeInView(page);
  const hiddenLeft = Array.from({ length: 13 }, (_unused, at) => at).filter((at) => !shownAtEnd.has(at));
  expect(await readyOf(page)).toEqual({ left: hiddenLeft.filter((at) => at !== 12).length, right: 0 });
  await expect.poll(() => spoken(page)).toMatch(/ready cards? out of view to the left\.$/);
  await shot(page, "play-area-ready-count-end");

  // The count is part of the chevron: a click on it still pages the row back.
  await page.mouse.click(zone.x + 22, zone.y + zone.height / 2 + 8);
  await settle(page);
  expect((await scrollOf(page)).scrollX).toBeLessThan(end.maxScroll);
});
