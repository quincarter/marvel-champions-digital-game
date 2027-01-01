import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "./helpers.js";
import { clickStop, hasStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { LOOSE, LOOSE_ROW, ROW, seedLooseGames } from "./stats-assign-games.fixtures.js";

/**
 * Statistics > Decks, games no deck answers for (issue #1827): their row offers a Showcase of the list the newest game
 * recorded and "These games belong to a deck". Moving them counts them in the deck's record, here and after a reload, and
 * Undo puts them back. On a phone a swipe that lifts over either button presses nothing (#227).
 */

const STATS = "PlayerStats";
const ASSIGN = `assign:${LOOSE}`;
const UNDO = `unassign:${LOOSE}`;

const stop = (page: Page, key: string) => page.locator(`[data-stop="${key}"]`);
const waitStop = (page: Page, key: string) =>
  waitFor(async () => ((await hasStop(page, key, STATS)) ? true : null), key, 30_000);

async function openDecksTab(page: Page): Promise<void> {
  await page.goto("/?screen=stats&tab=decks&unlock=all");
  await waitForScene(page, STATS, 30_000);
  await settle(page);
}

async function press(page: Page, key: string): Promise<void> {
  await waitStop(page, key);
  await stop(page, key).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await settle(page);
  await clickStop(page, key, STATS);
  await settle(page);
}

/** A touch swipe that begins below the control and lifts over it, then one that begins on it and lifts above. */
async function swipeOver(page: Page, key: string): Promise<void> {
  await stop(page, key).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await settle(page);
  const rect = (await routeStops(page, STATS))!.stops.find((s) => s.key === key)!.rect;
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  const cdp = await page.context().newCDPSession(page);
  for (const [from, to] of [
    [y + 120, y],
    [y, y - 120],
  ] as const) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from, id: 1 }] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: from + ((to - from) * i) / 10, id: 1 }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
  }
  await cdp.detach();
}

test("games with no deck are moved to one, stay moved after a reload, and can be undone", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  if (phone) await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  // On a phone, enough decks that the choice scrolls.
  await seedLooseGames(page, undefined, phone ? 12 : 0);
  await openDecksTab(page);

  await waitStop(page, ASSIGN);
  await expect(stop(page, LOOSE_ROW)).toContainText("2–0");
  await expect(stop(page, ROW)).toContainText("0–1");
  await expect(stop(page, `showcase:${LOOSE}`)).toContainText("as played on");

  // The Showcase of the recorded list opens, and closing it comes back.
  await press(page, `showcase:${LOOSE}`);
  await waitForScene(page, "DeckCheck");
  await waitFor(async () => ((await hasStop(page, "showcase-close", "DeckCheck")) ? true : null), "preview open");
  await clickStop(page, "showcase-close", "DeckCheck");
  await waitForScene(page, STATS);

  if (phone) {
    await waitStop(page, ASSIGN);
    await swipeOver(page, ASSIGN);
    expect(await activeScenes(page)).toContain(STATS);
    await expect(page.locator("mc-stats-assign")).toHaveCount(0);
  }

  await press(page, ASSIGN);
  if (phone) {
    // The choices fill the height, and start below the dark mode button at the top centre (a 20px tab here).
    await waitStop(page, "assign-to:custom:e2e-assign-deck-06");
    expect((await page.locator("mc-stats-assign mc-dialog .box").boundingBox())!.y).toBeGreaterThanOrEqual(20);
    // A swipe that scrolls the choices and lifts over one of them picks nothing.
    const scrolled = () =>
      page.locator("mc-stats-assign").evaluate((el) => (el as unknown as { scroller: HTMLElement }).scroller.scrollTop);
    await waitStop(page, "assign-to:custom:e2e-assign-deck-06");
    const before = await scrolled();
    await swipeOver(page, "assign-to:custom:e2e-assign-deck-06");
    await expect(page.locator("mc-stats-assign")).not.toContainText("Count 2 games");
    await expect(stop(page, "assign-to:custom:e2e-assign-deck-06")).toHaveCount(1);
    expect(await scrolled()).not.toBe(before);
  }
  await press(page, "assign-to:custom:e2e-assign-deck");
  await expect(page.locator("mc-stats-assign")).toContainText("Count 2 games");
  await press(page, "assign:confirm");
  await waitStop(page, UNDO);
  await expect(stop(page, LOOSE_ROW)).toHaveCount(0);
  await expect(stop(page, ROW)).toContainText("2–1");

  await openDecksTab(page);
  await waitStop(page, UNDO);
  await expect(stop(page, ROW)).toContainText("2–1");
  if (phone) {
    await swipeOver(page, UNDO);
    await expect(stop(page, ROW)).toContainText("2–1");
  }

  await press(page, UNDO);
  await waitStop(page, ASSIGN);
  await expect(stop(page, ROW)).toContainText("0–1");
  await expect(stop(page, LOOSE_ROW)).toContainText("2–0");
  expect(errors).toEqual([]);
});
