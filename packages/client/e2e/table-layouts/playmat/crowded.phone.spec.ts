import { expect, test, type Page } from "@playwright/test";
import { focusRect, isSceneUp, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { hook, openApp, type Rect } from "../../wave6-helpers-b.js";
import { countBuilds, facts, finger, splashGone, stops } from "../shared.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

/**
 * Twenty-five cards in play on a phone (#659): every one can be got at, and a finger that swipes a row or the sheet, or
 * stops one still gliding, presses nothing where it lifts. Scrolling moves what is drawn: the table is not built again.
 */

const SHEET = "PlaySheetOverlay";

async function openFull(page: Page): Promise<void> {
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
  await laidOut(page);
  await splashGone(page);
  await settle(page);
}

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`25 cards by touch at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await openFull(page);
    await countBuilds(page);
    const { swipe, tap } = await finger(page);
    const before = await facts(page);

    // The allies: more than their row holds. The hero stands at its head and does not scroll.
    const hero = (await zoneRect(page, "me"))!;
    const row = (await stops(page))
      .filter(([key, r]) => key.startsWith("card:") && r.x > hero.x + hero.width - 2 && Math.abs(r.y - hero.y) < 12)
      .sort(([, a], [, b]) => a.x - b.x);
    expect(row.length).toBeGreaterThan(1);
    const [key, start] = row[1]!;
    const from = centre(start);
    const flip = centre((await focusRect(page, "basic:changeForm"))!);
    // A fast swipe, stopped with a tap while it glides.
    await swipe(from, { x: hero.x + hero.width + 12, y: from.y }, 12);
    await tap(from);
    expect((await focusRect(page, key))?.x ?? -Infinity, "the row moved").toBeLessThan(start.x - 20);
    // Slow ones, lifted over another card and over a button far from the row.
    await swipe({ x: hero.x + hero.width + 30, y: from.y }, from, 60);
    await swipe(from, flip, 30);
    // And over the two controls nearest the cards.
    for (const near of ["playGroup:ally", "playAreaSort"])
      await swipe(from, centre((await focusRect(page, near))!), 40);
    await page.waitForTimeout(700);
    expect(await facts(page), "swiping presses nothing and builds nothing").toEqual(before);

    // Every card on one sheet, reached with a finger alone.
    await tap(centre((await focusRect(page, "playGroup:ally"))!));
    await waitFor(async () => ((await isSceneUp(page, SHEET)) ? true : null), "the sheet");
    await settle(page);
    const all = (await hook<string[]>(page, "__mcPlaySheetDebug", "all"))!;
    expect(all).toHaveLength(25);
    const list = (await hook<Rect>(page, "__mcPlaySheetDebug", "list"))!;
    const middle = list.x + list.width / 2;
    const opened = await facts(page);
    const seen = new Set<string>();
    for (let i = 0; i < 16 && seen.size < all.length; i++) {
      for (const card of (await hook<{ id: string }[]>(page, "__mcPlaySheetDebug", "cards")) ?? []) seen.add(card.id);
      await swipe({ x: middle, y: list.y + list.height * 0.8 }, { x: middle, y: list.y + list.height * 0.25 }, 25);
      await page.waitForTimeout(250);
    }
    expect([...seen].sort()).toEqual([...all].sort());
    expect(await facts(page), "nor does the sheet").toEqual(opened);
    expect(errors).toEqual([]);
  });

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
  { width: 440, height: 956 },
])
  test(`a question leaves the hand its height at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await openFull(page);
    await countBuilds(page);
    const { tap } = await finger(page);
    const hand = (await zoneRect(page, "hand"))!;
    const table = await stops(page);
    await tap(centre((await focusRect(page, "basic:thwart"))!));
    const cards = await waitFor(async () => {
      const found = (await stops(page)).filter(([key, r]) => key.startsWith("card:") && r.y >= hand.y - 2);
      return found.length > 0 ? found : null;
    }, "the hand under the question");
    await settle(page);
    for (const [, card] of cards) expect(card.height).toBeGreaterThanOrEqual(hand.height * 0.7);
    // The question stands on the hand, over the foot of the table: a press on its words reaches nothing below. The
    // words are the line under its buttons.
    const line = hand.y - 12;
    const under = table
      .filter(([, r]) => r.y < line && r.y + r.height > line + 1)
      .map(([, r]) => ({ x: r.x + r.width / 2, y: line }))
      .filter(({ x }) => x > hand.x + 4 && x < hand.x + hand.width - 4);
    expect(under.length, "something of the table lies under the question").toBeGreaterThan(0);
    const before = await facts(page);
    for (const at of under) await tap(at);
    await page.waitForTimeout(500);
    expect(await facts(page)).toEqual(before);
    expect(errors).toEqual([]);
  });
