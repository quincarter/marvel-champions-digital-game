/** What the browser tests of a card on the hero that only counts toward something share: each takes the layout's id. */
import { expect, type Page } from "@playwright/test";
import { activeScenes, findText, pressKey, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { keepLayoutIn, padTo } from "./layout-helpers.js";
import { cardRect, cast, centre, expectOnScreen, finger, hoverShown } from "./shared.js";

/** Spider-Man under a Hypnotic Gaze with two of its five charm counters (`store/dev-enchantress-game.ts`). */
async function openGaze(page: Page, layout: string): Promise<string> {
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&fixture=enchantress", { landing: "Board" });
  await settle(page);
  return gameFacts<string>(
    page,
    "(s) => Object.values(s.game.instances).find((one) => one.cardId === '55007a' && one.attachedTo).instanceId",
  );
}

const inspected = (page: Page, up: boolean) =>
  waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") === up ? true : null),
    `the large card ${up ? "up" : "gone"}`,
  );

/** The Gaze is a tile with its count in your play area, which the hero no longer says, and it opens as any card does. */
export async function gazeInPlay(page: Page, layout: string, how: "mouse" | "finger" | "pad"): Promise<void> {
  const errors = trackPageErrors(page);
  if (how === "pad") await installPad(page);
  const gaze = await openGaze(page, layout);
  const tile = await cardRect(page, gaze);
  expectOnScreen(page, tile, "the Gaze");
  expect(tile.width, "wide enough for its name").toBeGreaterThanOrEqual(50);
  const { hero } = await cast(page);
  const at = centre(tile);
  const on = await cardRect(page, hero);
  const apart = at.x > on.x + on.width || at.y > on.y + on.height;
  expect(apart, "clear of the hero").toBe(true);
  // The count is said once, on the tile.
  const counts = await findText(page, "2 of 5", "Board");
  expect(counts).toHaveLength(1);
  expect(Math.abs(counts[0]!.x - at.x)).toBeLessThanOrEqual(tile.width / 2);
  expect(Math.abs(counts[0]!.y - at.y)).toBeLessThanOrEqual(tile.height / 2);
  expect(await findText(page, "2/5 charm", "Board")).toEqual([]);

  if (how === "mouse") {
    await page.mouse.move(at.x, at.y);
    await expect.poll(() => hoverShown(page)).toBe(gaze);
    await page.mouse.click(at.x, at.y);
  } else if (how === "finger") await (await finger(page)).tap(at);
  else {
    await padWake(page);
    await padTo(page, `card:${gaze}`);
    await padTap(page, PAD.a);
  }
  await inspected(page, true);
  await pressKey(page, "Escape");
  await inspected(page, false);
  expect(errors).toEqual([]);
}

/** A finger that comes up from the hand and lifts over the tile presses nothing. */
export async function swipeOverGaze(page: Page, layout: string): Promise<void> {
  const gaze = await openGaze(page, layout);
  const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
  const from = centre(await cardRect(page, hand[1]!));
  await (await finger(page)).swipe(from, centre(await cardRect(page, gaze)), 20);
  await settle(page);
  expect(await activeScenes(page)).not.toContain("InspectOverlay");
}
