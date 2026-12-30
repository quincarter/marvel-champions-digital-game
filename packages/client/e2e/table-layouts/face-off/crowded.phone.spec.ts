import { expect, test } from "@playwright/test";
import { findText, focusRect, settle, trackPageErrors } from "../../helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { cast, centre, facts, fannedOut, finger, inPlayOf, seesEvery, splashGone, stops } from "../shared.js";
import { drawn, keepLayout, rectOf } from "./helpers.js";

/**
 * Twenty-five cards in play between two faces on a phone (#659): a finger that swipes from anything, or lifts over
 * anything, presses nothing; what lies over something else takes its presses alone; and every card can be got at.
 */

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
    const { swipe, tap } = await finger(page);
    const { villain, hero, scheme } = await cast(page);
    const before = await facts(page);

    const allies = await gameFacts<string[]>(
      page,
      "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'ally')",
    );
    const row = (await stops(page))
      .filter(([key]) => allies.some((id) => key === `card:${id}`))
      .sort(([, a], [, b]) => a.x - b.x);
    expect(row.length).toBeGreaterThan(1);
    const from = centre(row[1]![1]);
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
    expect(await facts(page), "swiping presses nothing").toEqual(before);

    // The buttons lie over the hero's face sideways: the ground between them is not a press on the face.
    const bar = await rectOf(page, "actionBar");
    await tap({ x: bar.x + bar.width - 1, y: bar.y + bar.height - 1 });
    await tap({ x: bar.x + 1, y: bar.y + 1 });
    await page.waitForTimeout(300);
    expect(await facts(page), "nor does the ground round the buttons").toEqual(before);

    // Every card is reached with a finger alone: each heading fans its own group out, and a swipe goes along it.
    for (const group of ["ally", "upgrade", "support"]) {
      const heading = `playGroup:${group}`;
      await tap(centre((await focusRect(page, heading))!));
      await fannedOut(page, group);
      await settle(page);
      const opened = await facts(page);
      await seesEvery(page, await inPlayOf(page, group), async (row) => {
        const y = row.y + row.height / 2;
        await swipe({ x: size.width * 0.6, y }, { x: size.width * 0.35, y }, 25);
      });
      expect(await facts(page), "going along it presses nothing").toEqual(opened);
      await tap(centre((await focusRect(page, heading))!));
      await fannedOut(page, null);
      await settle(page);
    }
    expect(await facts(page), "nor does fanning them out").toEqual(before);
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
      expect(await drawnUnder(page, count, words!), `the count of ${name}`).toBe(true);
    }
  });

/** Whether `words` stand under `rect` on the same picture: centered on it, less than two lines down. */
const drawnUnder = async (page: Page, words: string, rect: Rect) =>
  (await findText(page, words, "Board")).some(
    (each) =>
      each.text === words &&
      Math.abs(each.x - (rect.x + rect.width / 2)) < 8 &&
      each.y > rect.y + rect.height / 2 &&
      each.y < rect.y + rect.height + 40,
  );
