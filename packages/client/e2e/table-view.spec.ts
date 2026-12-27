import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickFocus,
  isPhonePage,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
  zoneRect,
} from "./helpers.js";
import { installPad, PAD, padHold, padRelease, padTap } from "./pad-e2e-helpers.js";
import { declineMulligans, openApp, startGame } from "./wave6-helpers-b.js";

/**
 * Table view (#659): the player picks the table's layout with the game still live beside the panel. Driven with the test-only
 * layout (`?tableLayouts=test`), whose zones are swapped left and right, so it holds whichever layouts the game ships.
 */

const OTHER = "layout:dev-mirror";

const panel = (page: Page) => page.locator("mc-table-view-page");
const stop = (page: Page, key: string) => page.locator(`[data-stop="${key}"]`);
const scene = (page: Page, key: string, up: boolean) =>
  waitFor(async () => ((await activeScenes(page)).includes(key) === up ? true : null), `${key} ${up ? "up" : "gone"}`);
/** How wide the game's canvas is on the page, against the page: 1 is the whole screen. */
const tableShare = (page: Page) =>
  page.evaluate(() => document.querySelector("#game canvas")!.getBoundingClientRect().width / window.innerWidth);
const picked = (page: Page, key: string) =>
  stop(page, key).evaluate((tile) => {
    const pressed = (root: Element | ShadowRoot): boolean =>
      (root instanceof Element && root.getAttribute("aria-pressed") === "true") ||
      [...root.querySelectorAll("*")].some((el) => pressed(el) || (el.shadowRoot ? pressed(el.shadowRoot) : false));
    return pressed(tile) || (tile.shadowRoot ? pressed(tile.shadowRoot) : false);
  });

async function openTable(page: Page): Promise<void> {
  await openApp(page, "unlock=all&tableLayouts=test");
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
  await declineMulligans(page);
  await settle(page);
}

test("picks a layout from the table, which stays live, shows it at once and keeps it", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openTable(page);
  const before = await zoneRect(page, "playArea");

  await clickFocus(page, "tableView");
  await expect(panel(page)).toBeVisible();
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);

  // What stands by the table's zones (the villain phase's panel) hears that they moved.
  await page.evaluate(() => {
    const board = window.__mcGame!.scene.getScene("Board");
    board.events.once("villain-dock-changed", () => document.body.setAttribute("data-zones-moved", ""));
  });
  await stop(page, OTHER).click();
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  await expect(page.locator("body[data-zones-moved]")).toBeAttached();
  // On a phone the play area is as wide as the screen, so swapping left and right leaves it where it was.
  if (!isPhonePage(page)) await expect.poll(async () => (await zoneRect(page, "playArea"))?.x).not.toBe(before!.x);

  await stop(page, "done").click();
  await scene(page, "TableViewOverlay", false);
  await expect.poll(() => tableShare(page)).toBeCloseTo(1, 2);
  // The table takes presses again, where it is drawn: its own button opens the panel once more.
  await clickFocus(page, "tableView");
  await expect.poll(() => picked(page, OTHER)).toBe(true);

  await openTable(page);
  await clickFocus(page, "tableView");
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  expect(errors).toEqual([]);
});

test("opens from Pause and goes back to it, and leads on to the same choice in Settings", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openTable(page);
  await pressKey(page, "Escape");
  await stop(page, "table-view").click();
  await expect(panel(page)).toBeVisible();
  await scene(page, "PauseOverlay", false);
  await stop(page, "done").click();
  await scene(page, "PauseOverlay", true);
  await scene(page, "TableViewOverlay", false);

  await stop(page, "table-view").click();
  await stop(page, "all-settings").click();
  await scene(page, "SettingsOverlay", true);
  const tile = stop(page, "row:table-layout:dev-mirror");
  await expect(tile).toBeInViewport();
  await tile.click();
  await expect.poll(() => picked(page, "row:table-layout:dev-mirror")).toBe(true);
  expect(errors).toEqual([]);
});

test("the keyboard and a pad open it, pick and close it", async ({ page }) => {
  test.skip(isPhonePage(page), "a desktop's keyboard and pad");
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await installPad(page);
  await openTable(page);

  await pressKey(page, "Shift+KeyV");
  await expect(panel(page)).toBeVisible();
  await scene(page, "TableViewOverlay", true);
  // The test layout is the last of them, however many the game ships.
  const layouts = await page.locator('[data-stop^="layout:"]').count();
  for (let step = 0; step < layouts; step++) await pressKey(page, "ArrowRight");
  await pressKey(page, "Enter");
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  await pressKey(page, "Escape");
  await scene(page, "TableViewOverlay", false);
  expect(await activeScenes(page)).not.toContain("PauseOverlay");

  await padHold(page, PAD.lt);
  await padTap(page, PAD.view);
  await padRelease(page, PAD.lt);
  await expect(panel(page)).toBeVisible();
  await padTap(page, PAD.b);
  await scene(page, "TableViewOverlay", false);
  expect(errors).toEqual([]);
});

test("makes way for a notice that opens by itself, which can then be answered", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openTable(page);
  await clickFocus(page, "tableView");
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);
  await page.evaluate(() =>
    window
      .__mcGame!.scene.getScene("Board")
      .scene.launch("OptionNoticeOverlay", { notices: [{ title: "Only one option", rows: [] }] }),
  );
  await scene(page, "OptionNoticeOverlay", true);
  await scene(page, "TableViewOverlay", false);
  await expect.poll(() => tableShare(page)).toBeCloseTo(1, 2);
  await stop(page, "ok").click();
  await scene(page, "OptionNoticeOverlay", false);
  expect(errors).toEqual([]);
});

test("offers every layout the game ships, today's table first", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openTable(page);
  await clickFocus(page, "tableView");
  await expect(panel(page)).toBeVisible();
  const tiles = page.locator('[data-stop^="layout:"]');
  await expect(tiles.first()).toHaveAttribute("data-stop", "layout:classic");
  expect(await tiles.count()).toBeGreaterThan(1);
  await expect.poll(() => picked(page, "layout:classic")).toBe(true);
  expect(errors).toEqual([]);
});
