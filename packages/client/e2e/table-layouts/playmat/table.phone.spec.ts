import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, type Rect } from "../../wave6-helpers-b.js";
import { cast, expectOnScreen, laidOut, openGame, rectOf } from "./helpers.js";

const ZONES = ["villain", "threat", "enemies", "encounter", "me", "myPiles", "hand", "actionBar"] as const;

const over = (a: Rect, b: Rect): boolean =>
  a.x + 1 < b.x + b.width && b.x + 1 < a.x + a.width && a.y + 1 < b.y + b.height && b.y + 1 < a.y + a.height;

test("a phone shows the whole table at once, upright and turned sideways, and a tap plays on it", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const { villain, hero, scheme } = await cast(page);
  for (const size of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 375, height: 667 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(size);
    await settle(page);
    await laidOut(page);
    const name = `${size.width} by ${size.height}`;
    expect(await zoneRect(page, "tabs"), `${name}: no tabs`).toBeNull();
    const rects = new Map<string, Rect>();
    for (const zone of ZONES) {
      const rect = await rectOf(page, zone);
      expectOnScreen(page, rect, `${name}: ${zone}`);
      for (const [other, at] of rects) expect(over(rect, at), `${name}: ${zone} over ${other}`).toBe(false);
      rects.set(zone, rect);
    }
    for (const id of [villain, hero, scheme]) {
      const card = await waitFor(() => focusRect(page, `card:${id}`), `${name}: a card everyone needs`);
      expectOnScreen(page, card, `${name}: a card everyone needs`);
    }
  }
  const form = () => gameFacts<string>(page, "(s) => s.game.players[0].identity.form");
  const before = await form();
  const flip = (await focusRect(page, "basic:changeForm"))!;
  await page.touchscreen.tap(flip.x + flip.width / 2, flip.y + flip.height / 2);
  await waitFor(async () => ((await form()) === before ? null : true), "the hero changed form");
  expect(errors).toEqual([]);
});
