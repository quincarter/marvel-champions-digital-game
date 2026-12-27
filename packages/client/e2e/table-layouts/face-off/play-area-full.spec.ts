import { expect, test, type Page } from "@playwright/test";
import {
  clickFocus,
  focusRect,
  isSceneUp,
  settle,
  tapFocus,
  trackPageErrors,
  waitFor,
  zoneRect,
} from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { focusedKey, LAYOUT, unreached } from "./helpers.js";

/**
 * Face-off (#659) at its fullest: 30 cards in play against four minions and three side schemes. Every stop can still be
 * reached, and the sheet of every card opens and closes by mouse, touch, keyboard and pad.
 */

test.use({ hasTouch: true });

const SHEET = "PlaySheetOverlay";

async function openFull(page: Page): Promise<void> {
  await page.addInitScript((tableLayout) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, tableLayout }));
  }, LAYOUT);
  await openApp(page, "screen=board&unlock=all&fixture=play-area-full&enemies=1", { landing: "Board" });
  // War Machine beside Iron Man: the Team-Up's picture comes up over the table first.
  // It closes by itself, so its record is waited on rather than the picture.
  await waitFor(
    () =>
      page.evaluate(() =>
        (window as unknown as { __mcTeamUpSplashLog?: { closed: boolean }[] }).__mcTeamUpSplashLog?.some(
          (splash) => splash.closed,
        ),
      ),
    "the Team-Up picture to have come and gone",
  );
  await settle(page);
}

const sheetIs = (page: Page, up: boolean) =>
  waitFor(async () => ((await isSceneUp(page, SHEET)) === up ? true : null), `the sheet ${up ? "open" : "closed"}`);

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
  test(`a very full table at ${size.width}x${size.height}: every stop reached, the sheet opened four ways`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await installPad(page);
    await openFull(page);

    await clickFocus(page, "playGroup:upgrade");
    await sheetIs(page, true);
    await page.keyboard.press("Escape");
    await sheetIs(page, false);

    await tapFocus(page, "playGroup:support");
    await sheetIs(page, true);
    await page.keyboard.press("Escape");
    await sheetIs(page, false);
    await settle(page);

    await page.keyboard.press("ArrowRight");
    await walkToGroup(page, (direction) =>
      page.keyboard.press({ up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft" }[direction]),
    );
    await page.keyboard.press("Space");
    await sheetIs(page, true);
    await page.keyboard.press("Escape");
    await sheetIs(page, false);
    await settle(page);

    await padWake(page);
    expect(await unreached(page)).toEqual([]);
    await walkToGroup(page, (direction) => padTap(page, PAD[direction]));
    await padTap(page, PAD.a);
    await sheetIs(page, true);
    await padTap(page, PAD.b);
    await sheetIs(page, false);
    expect(errors).toEqual([]);
  });
