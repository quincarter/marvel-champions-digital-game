import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "./helpers.js";
import { clickStop, hasStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { COPY, editFromDecks, PARENT, seedCopiedDeck } from "./stats-deck-history.fixtures.js";

/**
 * A copied deck that keeps its record (issue #1827): the Decks tab counts its parent's earlier games with its own, its
 * History tells the versions apart, and the switch there starts it fresh and back, also after a reload. The deck builder
 * shows the same switch. On a phone a swipe that lifts over the switch turns nothing (#227).
 */

const STATS = "PlayerStats";
const BUILDER = "DeckBuilder";
const HISTORY = `history:custom:${COPY}`;

const stop = (page: Page, key: string) => page.locator(`[data-stop="${key}"]`);
const panel = (page: Page) => page.locator("mc-stats-history");
const waitStop = (page: Page, key: string, scene: string) =>
  waitFor(async () => ((await hasStop(page, key, scene)) ? true : null), key, 30_000);

async function openDecksTab(page: Page): Promise<void> {
  await page.goto("/?screen=stats&tab=decks&unlock=all");
  await waitForScene(page, STATS, 30_000);
  await settle(page);
}

async function press(page: Page, key: string, scene = STATS): Promise<void> {
  await waitStop(page, key, scene);
  await stop(page, key).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await settle(page);
  await clickStop(page, key, scene);
  await settle(page);
}

/** A touch swipe that begins below the control and lifts over it, then one that begins on it and lifts above. */
async function swipeOver(page: Page, key: string, scene: string): Promise<void> {
  await stop(page, key).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await settle(page);
  const rect = (await routeStops(page, scene))!.stops.find((s) => s.key === key)!.rect;
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, at?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: at === undefined ? [] : [{ x, y: at, id: 1 }],
    });
  for (const [from, to] of [
    [y + 120, y],
    [y, y - 120],
  ] as const) {
    await touch("touchStart", from);
    for (let i = 1; i <= 10; i++) await touch("touchMove", from + ((to - from) * i) / 10);
    await touch("touchEnd");
    await settle(page);
  }
  await cdp.detach();
}

const keepBox = (page: Page) => stop(page, "history-keep");

test("a copy's history holds its parent's earlier games, and can be started fresh and back", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  if (phone) await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  await seedCopiedDeck(page);
  await openDecksTab(page);

  const row = stop(page, `row:deck:custom:${COPY}`);
  await waitStop(page, HISTORY, STATS);
  await expect(row).toContainText("6 games");
  await expect(row).toContainText("includes 3 games from Web of Justice");
  // The parent keeps its own four, and never changed: it has no History.
  await expect(stop(page, `row:deck:custom:${PARENT}`)).toContainText("4 games");
  await expect(stop(page, `history:custom:${PARENT}`)).toHaveCount(0);

  await press(page, HISTORY);
  await expect(panel(page)).toContainText("All together: 6 games · 83% won");
  await expect(panel(page)).toContainText("Version 2 · now");
  await expect(panel(page)).toContainText("1 game in a campaign");
  await expect(panel(page).locator("mc-stats-card")).toHaveCount(4);

  if (phone) {
    await swipeOver(page, "history-keep", STATS);
    await expect(keepBox(page)).toHaveAttribute("aria-checked", "true");
  } else {
    // Keyboard: Back closes it to its button.
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await press(page, HISTORY);
    // A mouse over a card opens the large card.
    await panel(page).locator("mc-stats-card").first().scrollIntoViewIfNeeded();
    await panel(page).locator("mc-stats-card mc-picture-tile").first().hover();
    await expect(page.locator(".mc-hover-popover")).toBeVisible();
  }

  await press(page, "history-keep");
  await expect(panel(page)).toContainText("All together: 3 games · 100% won");
  await openDecksTab(page);
  await waitStop(page, HISTORY, STATS);
  await expect(row).toContainText("3 games");
  await expect(row).not.toContainText("includes");
  await press(page, HISTORY);
  await expect(keepBox(page)).toHaveAttribute("aria-checked", "false");
  await press(page, "history-keep");
  await expect(panel(page)).toContainText("All together: 6 games");

  // The first version's Showcase opens, and closing it comes back to the tab.
  await press(page, "history-showcase:0");
  await waitForScene(page, "DeckCheck");
  await waitStop(page, "showcase-close", "DeckCheck");
  await clickStop(page, "showcase-close", "DeckCheck");
  await waitForScene(page, STATS);
  await waitStop(page, HISTORY, STATS);
  expect(errors).toEqual([]);
});

test("the deck builder shows whose record a copy keeps, and Save stores the answer", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  await seedCopiedDeck(page);
  const open = async (): Promise<void> => {
    await editFromDecks(page, COPY);
    await waitForScene(page, BUILDER, 30_000);
    await settle(page);
    if (await hasStop(page, "tab:deck", BUILDER)) await clickStop(page, "tab:deck", BUILDER);
    await waitStop(page, "keep-record", BUILDER);
  };
  await open();
  const keep = stop(page, "keep-record");
  await expect(keep).toContainText("Keep the record (3 games)");
  await expect(keep).toContainText("Web of Justice");
  await expect(keep).toContainText("2 cards changed");
  if (phone) {
    await swipeOver(page, "keep-record", BUILDER);
    await expect(keep).toHaveAttribute("aria-checked", "true");
  }
  await press(page, "keep-record", BUILDER);
  await expect(keep).toHaveAttribute("aria-checked", "false");
  await press(page, "save", BUILDER);
  await expect(page.getByText("Saved to your decks.")).toBeVisible();
  await open();
  await expect(keep).toHaveAttribute("aria-checked", "false");
  expect(errors).toEqual([]);
});
