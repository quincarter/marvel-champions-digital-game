import { expect, test, type Page } from "@playwright/test";
import { clickFocus, focusRect, settle, tapFocus, trackPageErrors, zoneRect } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { teamUpGone } from "../layout-helpers.js";
import { fannedOut } from "../shared.js";
import { focusedKey, keepLayout, unreached } from "./helpers.js";

/**
 * Face-off (#659) at its fullest: 30 cards in play against four minions and three side schemes. Every stop can still be
 * reached, and a heading fans its group out by mouse, touch, keyboard and pad.
 */

test.use({ hasTouch: true });

async function openFull(page: Page): Promise<void> {
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=play-area-full&enemies=1", { landing: "Board" });
  await teamUpGone(page);
  await settle(page);
}

/** Walks the ring down to the hand, then up to the cards in play and left to a group's heading or tile. */
async function walkToGroup(page: Page, press: (direction: "up" | "down" | "left") => Promise<void>): Promise<void> {
  const hand = (await zoneRect(page, "hand"))!;
  const at = async () => (await focusRect(page, await focusedKey(page))) ?? hand;
  const low = async () => (await at()).y + (await at()).height > hand.y + hand.height / 2;
  for (let i = 0; i < 4 && !(await low()); i++) await press("down");
  expect(await focusedKey(page)).not.toMatch(/^playGroup:/);
  for (let i = 0; i < 12 && !(await focusedKey(page)).startsWith("playGroup:"); i++) {
    const from = await focusedKey(page);
    await press((await low()) ? "up" : "left");
    // Nothing further left, as on the deck under the tiles: up from there.
    if ((await focusedKey(page)) === from) await press("up");
  }
  expect(await focusedKey(page)).toMatch(/^playGroup:/);
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 1180, height: 820 },
  { width: 820, height: 1180 },
])
  test(`a very full table at ${size.width}x${size.height}: every stop reached, a group fanned out four ways`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await installPad(page);
    await openFull(page);

    await clickFocus(page, "playGroup:upgrade");
    await fannedOut(page, "upgrade");
    await page.keyboard.press("Escape");
    await fannedOut(page, null);

    await tapFocus(page, "playGroup:support");
    await fannedOut(page, "support");
    await page.keyboard.press("Escape");
    await fannedOut(page, null);
    await settle(page);

    await page.keyboard.press("ArrowRight");
    await walkToGroup(page, (direction) =>
      page.keyboard.press({ up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft" }[direction]),
    );
    await page.keyboard.press("Space");
    await fannedOut(page, (await focusedKey(page)).split(":")[1]!);
    await page.keyboard.press("Escape");
    await fannedOut(page, null);
    await settle(page);

    await padWake(page);
    expect(await unreached(page)).toEqual([]);
    await walkToGroup(page, (direction) => padTap(page, PAD[direction]));
    await padTap(page, PAD.a);
    await fannedOut(page, (await focusedKey(page)).split(":")[1]!);
    await padTap(page, PAD.b);
    await fannedOut(page, null);
    expect(errors).toEqual([]);
  });
