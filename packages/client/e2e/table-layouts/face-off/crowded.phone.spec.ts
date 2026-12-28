import { expect, test } from "@playwright/test";
import { findText, focusRect, isSceneUp, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { hook, openApp, type Rect } from "../../wave6-helpers-b.js";
import { cast, centre, countBuilds, facts, finger, splashGone, stops } from "../shared.js";
import { drawn, keepLayout, rectOf } from "./helpers.js";

/**
 * Twenty-five cards in play between two faces on a phone (#659): a finger that swipes from anything, or lifts over
 * anything, presses nothing; what lies over something else takes its presses alone; and every card can be got at.
 */

const SHEET = "PlaySheetOverlay";

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`25 cards by touch at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
    await splashGone(page);
    await settle(page);
    await countBuilds(page);
    const { swipe, tap } = await finger(page);
    const { villain, hero, scheme } = await cast(page);
    const before = await facts(page);
    const sideways = size.width > size.height;

    const area = await rectOf(page, "playArea");
    const allies = (await stops(page))
      .filter(([key, r]) => key.startsWith("card:") && r.x >= area.x - 1 && r.y >= area.y - 1 && r.y < area.y + 12)
      .sort(([, a], [, b]) => a.x - b.x);
    expect(allies.length).toBeGreaterThan(1);
    const [key, start] = allies[1]!;
    const from = centre(start);
    // Sideways the allies are more than their row holds. A fast swipe, stopped with a tap while it glides.
    if (sideways) {
      await swipe(from, { x: area.x + 8, y: from.y }, 12);
      await tap(from);
      expect((await focusRect(page, key))?.x ?? -Infinity, "the row moved").toBeLessThan(start.x - 20);
      await swipe({ x: area.x + 20, y: from.y }, from, 60);
    }
    // From a card, both faces and the scheme, lifted over a button, a face and another card.
    const endTurn = centre((await focusRect(page, "basic:endTurn"))!);
    const flip = centre((await focusRect(page, "basic:changeForm"))!);
    const [me, him, threat] = await Promise.all(
      [hero, villain, scheme].map(async (id) => centre((await focusRect(page, `card:${id}`))!)),
    );
    for (const [a, b] of [
      [from, flip],
      [from, endTurn],
      [me!, him!],
      [him!, from],
      [threat!, endTurn],
    ] as const)
      await swipe(a, b, 20);
    await page.waitForTimeout(700);
    expect(await facts(page), "swiping presses nothing and builds nothing").toEqual(before);

    // The buttons lie over the hero's face sideways: the ground between them is not a press on the face.
    const bar = await rectOf(page, "actionBar");
    await tap({ x: bar.x + bar.width - 1, y: bar.y + bar.height - 1 });
    await tap({ x: bar.x + 1, y: bar.y + 1 });
    await page.waitForTimeout(300);
    expect(await facts(page), "nor does the ground round the buttons").toEqual(before);

    // Every card on one sheet, reached with a finger alone.
    await tap(centre((await focusRect(page, "playGroup:ally"))!));
    await waitFor(async () => ((await isSceneUp(page, SHEET)) ? true : null), "the sheet");
    await settle(page);
    const all = (await hook<string[]>(page, "__mcPlaySheetDebug", "all"))!;
    expect(all).toHaveLength(25);
    const list = (await hook<Rect>(page, "__mcPlaySheetDebug", "list"))!;
    const middle = list.x + list.width / 2;
    const opened = await facts(page);
    // Its own heading, with minions or the hand's buttons under it.
    await tap({ x: list.x + 12, y: list.y - 12 });
    const seen = new Set<string>();
    for (let i = 0; i < 16 && seen.size < all.length; i++) {
      for (const card of (await hook<{ id: string }[]>(page, "__mcPlaySheetDebug", "cards")) ?? []) seen.add(card.id);
      await swipe({ x: middle, y: list.y + list.height * 0.8 }, { x: middle, y: list.y + list.height * 0.25 }, 25);
      await page.waitForTimeout(250);
    }
    expect([...seen].sort()).toEqual([...all].sort());
    expect(await facts(page), "nor does the sheet, or what it covers").toEqual(opened);
    expect(errors).toEqual([]);
  });

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`a stone deck and its discard say their counts at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await installWave6Helpers(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=marks&kind=gauntlet", { landing: "Board" });
    await settle(page);
    for (const [name, count] of [
      ["STONE DECK", "5"],
      ["STONE DISCARD", "0"],
    ] as const) {
      const words = await drawn(page, name);
      expect(words, `${name} whole`).not.toBeNull();
      expect(await drawnBeside(page, count, words!), `the count of ${name}`).toBe(true);
    }
  });

/** Whether `words` stand just to the right of `rect`, on its line. */
const drawnBeside = async (page: Page, words: string, rect: Rect) =>
  (await findText(page, words, "Board")).some(
    (each) =>
      each.text === words &&
      each.x > rect.x + rect.width &&
      each.x < rect.x + rect.width + 30 &&
      Math.abs(each.y - (rect.y + rect.height / 2)) < 8,
  );
