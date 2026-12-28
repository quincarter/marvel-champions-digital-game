import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { facts, finger, splashGone, stops } from "../shared.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

/**
 * A closed stack on a phone (#659): a finger that swipes it brings another card to the front, and nothing opens, plays
 * or scrolls, wherever the finger lifts.
 */

/** The upgrades' cards under their heading, and the one in front: the only one wider than a strip. */
async function upgrades(page: Page): Promise<{ readonly front: string; readonly cards: [string, Rect][] }> {
  const heading = (await focusRect(page, "playGroup:upgrade"))!;
  const cards = (await stops(page)).filter(
    ([key, r]) =>
      key.startsWith("card:") &&
      r.x >= heading.x - 2 &&
      r.x + r.width <= heading.x + heading.width + 2 &&
      r.y >= heading.y + heading.height - 2 &&
      r.y < heading.y + heading.height + 20,
  );
  const widest = Math.max(...cards.map(([, r]) => r.width));
  // Copies of one card lie on one tile, under one rect: all their ids stand for it.
  const front = cards
    .filter(([, r]) => r.width === widest)
    .map(([key]) => key)
    .sort()
    .join();
  return { front, cards };
}

for (const size of [
  { width: 375, height: 667 },
  { width: 412, height: 730 },
])
  test(`a swipe thumbs through a closed stack and presses nothing at ${size.width}x${size.height}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "a real finger");
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
    await laidOut(page);
    await splashGone(page);
    await settle(page);
    const { swipe } = await finger(page);

    const state = async () => {
      const { scenes, game } = await facts(page);
      return {
        scenes,
        game,
        all: await activeScenes(page),
        // Nothing scrolled, and no group opened into a row.
        heading: await focusRect(page, "playGroup:upgrade"),
        hero: await zoneRect(page, "me"),
      };
    };
    const before = await state();
    const frontNow = async () => (await upgrades(page)).front;
    const changedFrom = (card: string) =>
      waitFor(async () => ((await frontNow()) === card ? null : true), "another card in front");

    // The stack stands at the mat's left edge: a swipe for the next card starts on its rightmost strip.
    const rightmost = async () => {
      const { front, cards } = await upgrades(page);
      expect(cards.length, "a stack of several").toBeGreaterThan(3);
      const [, rect] = [...cards].sort(([, a], [, b]) => b.x - a.x)[0]!;
      return { front, from: centre(rect) };
    };
    const first = await rightmost();
    await swipe(first.from, { x: first.from.x - 60, y: first.from.y }, 30);
    await changedFrom(first.front);
    await settle(page);

    // Back the other way, lifted over End turn.
    const second = await rightmost();
    const end = centre((await focusRect(page, "basic:endTurn"))!);
    await swipe(second.from, end, 30);
    await changedFrom(second.front);
    await page.waitForTimeout(700);

    expect(await state(), "swiping opens, plays and scrolls nothing").toEqual(before);
    expect(errors).toEqual([]);
  });

test("a swipe thumbs through the villain's attachments and presses nothing", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a real finger");
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=villain-stack", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const { swipe } = await finger(page);
  const attached = await gameFacts<string[]>(
    page,
    "(s) => s.game.instances[s.game.villains[0].instanceId].attachments",
  );
  expect(attached).toHaveLength(3);
  const stack = async () => {
    const cards = (await stops(page)).filter(([key]) => attached.some((id) => key === `card:${id}`));
    const [front] = [...cards].sort(([, a], [, b]) => b.width - a.width)[0]!;
    const right = Math.max(...cards.map(([, r]) => r.x + r.width));
    return { front, from: { x: right - 4, y: cards[0]![1].y + cards[0]![1].height / 2 } };
  };
  const changedFrom = (card: string) =>
    waitFor(async () => ((await stack()).front === card ? null : true), "another card in front");
  const state = async () => {
    const { scenes, game } = await facts(page);
    return { scenes, game, all: await activeScenes(page), villain: await zoneRect(page, "villain") };
  };
  const before = await state();

  // At the screen's left edge: a swipe for the next card starts at the stack's right end.
  const first = await stack();
  await swipe(first.from, { x: first.from.x - 52, y: first.from.y }, 30);
  await changedFrom(first.front);
  await settle(page);

  // Back the other way, lifted over the villain, who is level with the stack.
  const second = await stack();
  const villain = centre((await zoneRect(page, "villain"))!);
  await swipe(second.from, { x: villain.x, y: second.from.y }, 30);
  await changedFrom(second.front);
  await page.waitForTimeout(700);

  expect(await state(), "swiping opens, plays and scrolls nothing").toEqual(before);
  expect(errors).toEqual([]);
});
