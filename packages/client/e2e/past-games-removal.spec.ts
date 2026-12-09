import { expect, test, type Locator, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";
import { savedIds, seedPastGames } from "./past-games-seed.js";
import { shotAtSizes } from "./shot-sizes.js";

/**
 * Past games, "Remove from history" (#1159): one game from its own action, behind a confirm; several from the "Remove
 * games…" sheet, picked by platform chip and "older than" chip with a live preview. The saves go, so the list and the
 * stats (which read the saved games) lose them. On a phone a swipe that lifts over the Remove games… button or over a
 * chip in the sheet presses nothing. `SHOT_DIR` saves screenshots of each state at every size.
 */

const panel = '#mc-outlet [data-scene="PastGames"]';
const SHOTS = process.env.SHOT_DIR ?? "";

const stop = (page: Page, key: string): Locator => page.locator(`${panel} [data-stop="${key}"]`);
const rows = (page: Page): Locator => page.locator(`${panel} [data-stop^="game:"]`);
const isPhone = (page: Page): boolean => page.viewportSize()!.width < 700;

/** A press the way the device makes it: a tap on a phone, a click on a desktop. */
async function press(page: Page, target: Locator): Promise<void> {
  await target.scrollIntoViewIfNeeded();
  if (isPhone(page)) await target.tap();
  else await target.click();
}

async function openPastGames(page: Page): Promise<void> {
  await openApp(page, "screen=past-games&unlock=all", { landing: "PastGames" });
  await expect(rows(page).first()).toBeAttached();
}

/** The screen again at the page's current size, as a player opening it there sees it. */
async function reopen(page: Page): Promise<void> {
  await page.goto("/?screen=past-games&unlock=all");
  await waitFor(async () => ((await rows(page).count()) > 0 ? true : null), "the rows are listed", 30_000);
}

/** The macOS game's details, then Remove from history (a click works at every width, the layout follows the width). */
async function askAboutMacGame(page: Page, then?: "remove"): Promise<void> {
  await stop(page, "game:seed-macos-mid").click();
  if (then === "remove") await stop(page, "action:remove").click();
}

/** A finger drag from `from` to `to`, lifted at `to` (a real touch sequence over CDP). */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= 10; i++) {
    await page.waitForTimeout(16);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10, id: 1 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

/**
 * The sheet is what the player sees at its Keep it button, not the details popup under it (an inert popup is skipped by
 * Playwright's own hit test, so a covered sheet still "clicks": this asks the page what is painted there).
 */
async function expectSheetOnTop(page: Page): Promise<void> {
  const chain = await stop(page, "remove:cancel").evaluate((button) => {
    const box = button.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const tags: string[] = [];
    let root: Document | ShadowRoot | undefined = document;
    while (root) {
      const found: Element | null = root.elementFromPoint(x, y);
      if (!found) break;
      tags.push(found.tagName.toLowerCase());
      root = found.shadowRoot ?? undefined;
    }
    return tags;
  });
  expect(chain, "the question is painted over the details popup").toContain("mc-past-games-remove");
  expect(chain).not.toContain("mc-past-game-details");
}

const centerOf = async (target: Locator): Promise<{ x: number; y: number }> => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("one game leaves history from its Remove action after a confirm; the others and the saves it left stay", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await seedPastGames(page);
  const before = await savedIds(page);
  expect(before).toHaveLength(4);
  await openPastGames(page);
  await expect(rows(page)).toHaveCount(4);

  // Open the macOS game's details (the side panel on a desktop, the popup on a phone) and press Remove from history.
  await press(page, stop(page, "game:seed-macos-mid"));
  await expect(stop(page, "action:remove")).toBeVisible();
  await expect(stop(page, "action:remove")).toContainText("Remove from history");
  await shotAtSizes(page, SHOTS, "past-games-remove-action", {
    prepare: async () => {
      await reopen(page);
      await askAboutMacGame(page);
      await stop(page, "action:remove").scrollIntoViewIfNeeded();
    },
  });
  await reopen(page);
  await press(page, stop(page, "game:seed-macos-mid"));
  await press(page, stop(page, "action:remove"));

  // The question names the cost; Keep it leaves everything as it was.
  await expect(stop(page, "remove:confirm")).toBeVisible();
  await expect(page.locator(`${panel} mc-past-games-remove`)).toContainText("Remove this game from your history?");
  await expectSheetOnTop(page);
  await shotAtSizes(page, SHOTS, "past-games-remove-one", {
    prepare: async () => {
      await reopen(page);
      await askAboutMacGame(page, "remove");
    },
  });
  await reopen(page);
  await press(page, stop(page, "game:seed-macos-mid"));
  await press(page, stop(page, "action:remove"));
  await press(page, stop(page, "remove:cancel"));
  await expect(stop(page, "remove:confirm")).toHaveCount(0);
  await expect(rows(page)).toHaveCount(4);
  expect(await savedIds(page)).toEqual(before);

  // Confirming removes that game only.
  await press(page, stop(page, "action:remove"));
  await press(page, stop(page, "remove:confirm"));
  await waitFor(async () => ((await rows(page).count()) === 3 ? true : null), "the list drops to three games");
  await expect(stop(page, "game:seed-macos-mid")).toHaveCount(0);
  const after = await savedIds(page);
  expect(after).toEqual(before.filter((id) => id !== "seed-macos-mid"));
  // The stats read the saved games: three finished games are left to count (one loss fewer).
  expect(after).toHaveLength(3);
  expect(errors).toEqual([]);
});

test("Remove games… picks by platform and age with a live preview, and removes only what the preview says", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await seedPastGames(page);
  await openPastGames(page);
  await expect(rows(page)).toHaveCount(4);

  await press(page, stop(page, "remove-open"));
  const sheet = page.locator(`${panel} mc-past-games-remove`);
  await expect(sheet).toContainText("Remove games from your history");
  // Nothing is picked: the preview says how to pick, and Remove is off.
  await expect(sheet).toContainText("Choose a platform, a device or a date");
  await expect(stop(page, "remove:confirm")).toHaveAttribute("disabled", "");
  await shotAtSizes(page, SHOTS, "past-games-remove-many-empty", {
    prepare: async () => {
      await reopen(page);
      await stop(page, "remove-open").click();
    },
  });
  await reopen(page);
  await press(page, stop(page, "remove-open"));

  // Three platforms are in the history: web, Windows (two games), macOS.
  await expect(stop(page, "remove:platform:web")).toBeVisible();
  await expect(stop(page, "remove:platform:macos")).toBeVisible();
  await press(page, stop(page, "remove:platform:windows"));
  await expect(sheet).toContainText("2 games, 2 wins");
  await expect(stop(page, "remove:confirm")).toContainText("Remove 2 games");

  // "Older than a year" narrows the Windows games to the one from 400 days ago.
  await press(page, stop(page, "remove:older:365"));
  await expect(sheet).toContainText("1 game, 1 win");
  await expect(stop(page, "remove:confirm")).toContainText("Remove 1 game");
  await shotAtSizes(page, SHOTS, "past-games-remove-many-filtered", {
    prepare: async () => {
      await reopen(page);
      await stop(page, "remove-open").click();
      await stop(page, "remove:platform:windows").click();
      await stop(page, "remove:older:365").click();
    },
  });
  await reopen(page);
  await press(page, stop(page, "remove-open"));
  await press(page, stop(page, "remove:platform:windows"));
  await press(page, stop(page, "remove:older:365"));
  // Pressed again it lets go, and the preview goes back to both.
  await press(page, stop(page, "remove:older:365"));
  await expect(sheet).toContainText("2 games, 2 wins");

  // A day typed in From cuts the older game out; the preview follows.
  const from = new Date(Date.now() - 30 * 86_400_000);
  const day = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}`;
  await stop(page, "remove:from").fill(day);
  await expect(sheet).toContainText("1 game, 1 win");
  await stop(page, "remove:from").fill("");
  await expect(sheet).toContainText("2 games, 2 wins");

  // Keep them closes the sheet and removes nothing.
  await press(page, stop(page, "remove:cancel"));
  await expect(stop(page, "remove:confirm")).toHaveCount(0);
  expect(await savedIds(page)).toHaveLength(4);

  // Windows, confirmed: both Windows games go; the web and macOS games stay.
  await press(page, stop(page, "remove-open"));
  await press(page, stop(page, "remove:platform:windows"));
  await expect(sheet).toContainText("2 games, 2 wins");
  await press(page, stop(page, "remove:confirm"));
  await waitFor(async () => ((await rows(page).count()) === 2 ? true : null), "the list drops to two games");
  await expect(stop(page, "game:seed-windows-recent")).toHaveCount(0);
  await expect(stop(page, "game:seed-windows-old")).toHaveCount(0);
  await expect(stop(page, "game:seed-macos-mid")).toBeAttached();
  const left = await savedIds(page);
  expect(left).toHaveLength(2);
  expect(left).toContain("seed-macos-mid");
  expect(errors).toEqual([]);
});

test("on a phone a swipe lifting over Remove games… or over a chip in the sheet presses nothing", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "the touch release is the phone's case");
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await seedPastGames(page);
  await openPastGames(page);

  // Up from a row, lifting on the Remove games… button above the list: a scroll, not a press.
  const button = await centerOf(stop(page, "remove-open"));
  const row = await centerOf(rows(page).first());
  await swipe(page, { x: button.x, y: row.y + 40 }, button);
  await settle(page, { quietMs: 400, maxMs: 2500 });
  await expect(stop(page, "remove:confirm")).toHaveCount(0);

  // A tap opens the sheet; a swipe from the preview line lifting over a chip toggles nothing.
  await page.touchscreen.tap(button.x, button.y);
  const sheet = page.locator(`${panel} mc-past-games-remove`);
  await expect(stop(page, "remove:confirm")).toBeVisible();
  const chip = await centerOf(stop(page, "remove:platform:windows"));
  const preview = await centerOf(sheet.locator(".preview"));
  await swipe(page, { x: chip.x, y: preview.y }, chip);
  await settle(page, { quietMs: 400, maxMs: 2500 });
  await expect(sheet).toContainText("Choose a platform, a device or a date");
  await expect(stop(page, "remove:platform:windows")).not.toHaveAttribute("selected", "");
  // A real tap on the chip does toggle it.
  await page.touchscreen.tap(chip.x, chip.y);
  await expect(sheet).toContainText("2 games, 2 wins");
  expect(await savedIds(page)).toHaveLength(4);
  expect(errors).toEqual([]);
});
