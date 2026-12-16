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
interface Ready {
  readonly left: number;
  readonly right: number;
  /** What each chevron's tab reads as drawn, null where it shows none. */
  readonly tabs: { readonly left: string | null; readonly right: string | null };
}
/** The row's count (read without telling the screen reader) and what the chevrons draw. */
const readyOf = async (page: Page): Promise<Ready> => (await board<Ready>(page, "playAreaReady"))!;
const scrollOf = async (page: Page): Promise<{ scrollX: number; maxScroll: number }> =>
  (await board<{ scrollX: number; maxScroll: number }>(page, "playAreaScroll"))!;
/**
 * How many cards the play area shows wholly in view: every card's focus rect inside the zone, of a ready card's
 * full width (the most common width; a card cut by an edge is narrower). An exhausted card's focus rect is its whole
 * slot too, so the caller takes out the exhausted cards it knows are in view.
 */
const wholeCardsInView = async (page: Page, zone: Rect): Promise<number> => {
  const all = (await board<[string, Rect][]>(page, "allFocusRects")) ?? [];
  const cards = all
    .filter(([key]) => key.startsWith("card:"))
    .map(([, rect]) => rect)
    .filter((rect) => rect.y >= zone.y && rect.y + rect.height <= zone.y + zone.height + 1);
  const widths = new Map<number, number>();
  for (const rect of cards) widths.set(Math.round(rect.width), (widths.get(Math.round(rect.width)) ?? 0) + 1);
  const full = [...widths.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  return cards.filter((rect) => Math.abs(Math.round(rect.width) - full) <= 1).length;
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
  expect(await readyOf(page)).toEqual({ left: 0, right: 0, tabs: { left: null, right: null } });

  // Thirteen cards, two of them exhausted and out of view at the end of the row.
  const exhausted = [11, 12];
  await board(page, "setBoardPad", { playArea: 13, playAreaExhausted: exhausted });
  await settle(page);
  expect((await scrollOf(page)).scrollX).toBe(0);
  // Both exhausted cards are at the end of the row, out of view at its start.
  const readyHidden = 13 - exhausted.length - (await wholeCardsInView(page, zone));
  expect(readyHidden, "some ready cards start out of view").toBeGreaterThan(0);
  // The hook only reads; what the screen reader hears comes from the row's own draw.
  await expect.poll(() => spoken(page)).toBe(`${readyHidden} ready cards out of view to the right.`);
  expect(await readyOf(page), "exhausted cards out of view are not counted").toEqual({
    left: 0,
    right: readyHidden,
    tabs: { left: null, right: `${readyHidden} ready` },
  });
  await shot(page, "play-area-ready-count-start");

  // Readying one of the two exhausted cards adds it to the count.
  await board(page, "setBoardPad", { playArea: 13, playAreaExhausted: [12] });
  await settle(page);
  expect((await readyOf(page)).tabs.right).toBe(`${readyHidden + 1} ready`);

  // Scrolled to the end, the count moves to the left chevron.
  await page.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2);
  await page.mouse.wheel(0, 5000);
  await settle(page);
  const end = await scrollOf(page);
  expect(end.scrollX).toBe(end.maxScroll);
  // The exhausted last card is wholly in view at the end of the row: one of the whole slots is not a ready card.
  const readyLeft = 12 - ((await wholeCardsInView(page, zone)) - 1);
  expect(readyLeft).toBeGreaterThan(0);
  // The wheel scroll alone (no redraw of the board) moves the count and the spoken line to the left.
  await expect
    .poll(() => spoken(page))
    .toBe(`${readyLeft} ready ${readyLeft === 1 ? "card" : "cards"} out of view to the left.`);
  expect(await readyOf(page)).toEqual({ left: readyLeft, right: 0, tabs: { left: `${readyLeft} ready`, right: null } });
  await shot(page, "play-area-ready-count-end");

  // The count is part of the chevron: a click on it still pages the row back.
  await page.mouse.click(zone.x + 22, zone.y + zone.height / 2 + 8);
  await settle(page);
  expect((await scrollOf(page)).scrollX).toBeLessThan(end.maxScroll);
});
