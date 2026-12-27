import { expect, test, type Page } from "@playwright/test";
import { focusRect, isSceneUp, settle, trackPageErrors, waitFor } from "../../helpers.js";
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
  await waitFor(async () => ((await isSceneUp(page, "TeamUpSplashOverlay")) ? true : null), "the Team-Up picture");
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await isSceneUp(page, "TeamUpSplashOverlay")) ? null : true), "the table alone");
  await settle(page);
}

const sheetIs = (page: Page, up: boolean) =>
  waitFor(async () => ((await isSceneUp(page, SHEET)) === up ? true : null), `the sheet ${up ? "open" : "closed"}`);

/** The middle of a group's heading or tile. */
async function groupAt(page: Page, group: string): Promise<{ x: number; y: number }> {
  const rect = await waitFor(() => focusRect(page, `playGroup:${group}`), `the ${group} heading`);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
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

    const upgrades = await groupAt(page, "upgrade");
    await page.mouse.click(upgrades.x, upgrades.y);
    await sheetIs(page, true);
    await page.keyboard.press("Escape");
    await sheetIs(page, false);

    const supports = await groupAt(page, "support");
    await page.touchscreen.tap(supports.x, supports.y);
    await sheetIs(page, true);
    await page.keyboard.press("Escape");
    await sheetIs(page, false);
    await settle(page);

    // By keyboard: up from the hand to the cards in play, then left to the heading in front of them.
    const walk = async (press: (direction: "up" | "left") => Promise<void>): Promise<void> => {
      for (let i = 0; i < 8 && !(await focusedKey(page)).startsWith("playGroup:"); i++) {
        const own = await focusRect(page, await focusedKey(page));
        const heads = await groupAt(page, "upgrade");
        await press(own && own.y > heads.y + 60 ? "up" : "left");
      }
      expect(await focusedKey(page)).toMatch(/^playGroup:/);
    };
    await page.keyboard.press("ArrowRight");
    await walk((direction) => page.keyboard.press(direction === "up" ? "ArrowUp" : "ArrowLeft"));
    await page.keyboard.press("Space");
    await sheetIs(page, true);
    await page.keyboard.press("Escape");
    await sheetIs(page, false);
    await settle(page);

    await padWake(page);
    expect(await unreached(page)).toEqual([]);
    await walk((direction) => padTap(page, PAD[direction]));
    await padTap(page, PAD.a);
    await sheetIs(page, true);
    await padTap(page, PAD.b);
    await sheetIs(page, false);
    expect(errors).toEqual([]);
  });
