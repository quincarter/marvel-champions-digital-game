import { expect, type Browser, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openJoinLink, test } from "./live-room-helpers.js";
import { clickStop, installWave6Helpers, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * Change game mode in the lobby, over the real room logic (#1651): a room that went to Epic could not be changed to any
 * other mode, since the server refused the change without a word on screen. Every mode has a way to every other and back,
 * with a guest seated and hosting an Epic table, and the lobby's own controls work after it. The wider matrix of seats and
 * tables is in `scenes/room-lobby/lobby-mode-switch.test.ts`.
 */

const SCENE = "RoomLobby";
const PICKER = "RoomModePickerOverlay";
const TITLES = { standard: "Standard", epic: "Epic", competitive: "Competitive", campaign: "Campaign" } as const;
type Mode = keyof typeof TITLES;

const lobby = (page: Page) => page.locator(`[data-scene="${SCENE}"] mc-room-lobby-page`);
const settings = (page: Page) => lobby(page).locator("mc-lobby-settings");
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 1440) < 700;

/** The settings are behind a tab on a phone. */
async function showTab(page: Page, tab: "seats" | "settings"): Promise<void> {
  if (isPhone(page)) await clickStop(page, `tab:${tab}`, SCENE);
}

const seatStops = async (page: Page): Promise<string[]> =>
  ((await routeStops(page, SCENE))?.stops ?? []).map((stop) => stop.key).filter((key) => key.startsWith("seat:"));

/** The lobby's bottom line, where it says so when the room refused something. */
const footer = (page: Page) => lobby(page).locator('[data-key="footer-words"]').first();

/** A player who has already said their name, so Host and the join link do not ask for one. */
async function named(page: Page, name: string): Promise<void> {
  await installWave6Helpers(page);
  await quietGuide(page);
  await page.addInitScript((onlineName) => {
    const stored = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, ...stored, onlineName }));
  }, name);
}

async function hostRoom(page: Page): Promise<string> {
  await named(page, "Mara");
  await page.goto("/?screen=online");
  await waitForScene(page, "Online", 30_000);
  await clickStop(page, "host", "Online");
  await waitForScene(page, SCENE, 30_000);
  return waitFor(
    () => page.evaluate(() => new URLSearchParams(location.search).get("room")),
    "the room's code",
    60_000,
  );
}

/** A second player, in the room by its link. */
async function guestIn(browser: Browser, baseURL: string, code: string): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await named(page, "Ava");
  await openJoinLink(page, code);
  await waitForScene(page, SCENE, 60_000);
  return page;
}

/** Change game mode, the mode's box, Play; then the lobby says the new mode. */
async function changeTo(page: Page, mode: Exclude<Mode, "campaign">): Promise<void> {
  await showTab(page, "settings");
  await clickStop(page, "epicmode:change", SCENE);
  await waitForScene(page, PICKER, 15_000);
  await clickStop(page, `mode:${mode}`, PICKER);
  await clickStop(page, "play", PICKER);
  await expect.poll(() => activeScenes(page)).not.toContain(PICKER);
  await expect(settings(page).locator(".mode-title")).toHaveText(TITLES[mode], { timeout: 15_000 });
  await expect(footer(page)).not.toContainText("could not do that");
}

test("the host changes the game mode to each mode and back, Epic included", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await hostRoom(page);
  for (const mode of [
    "epic",
    "standard",
    "epic",
    "competitive",
    "epic",
    "standard",
    "competitive",
    "standard",
  ] as const)
    await changeTo(page, mode);
  // The seats that came back are the lobby's ordinary ones: the count steps, and one can be taken.
  await showTab(page, "seats");
  await expect.poll(async () => (await seatStops(page)).length).toBe(2);
  await clickStop(page, "seats:more", SCENE);
  await expect.poll(async () => (await seatStops(page)).length).toBe(3);
  expect(errors).toEqual([]);
});

test("the whole label of Change game mode shows, in every mode", async ({ page }) => {
  await hostRoom(page);
  for (const mode of ["epic", "competitive", "standard"] as const) {
    await changeTo(page, mode);
    const button = settings(page).locator('[data-key="epicmode:change"]').first();
    await expect(button).toBeVisible();
    await settle(page);
    // Neither the button nor anything inside it has more words than it shows.
    const cut = await button.evaluate((element) => {
      const all: Element[] = [];
      const walk = (node: Element): void => {
        all.push(node);
        for (const child of [...(node.shadowRoot?.children ?? []), ...node.children]) walk(child);
      };
      walk(element);
      return all.filter((one) => one.clientWidth > 0 && one.scrollWidth > one.clientWidth).map((one) => one.className);
    });
    expect(cut, mode).toEqual([]);
  }
});

test("Epic changes back with a guest in a seat and hosting a table, and both keep their seats", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(240_000);
  const code = await hostRoom(page);
  const guest = await guestIn(browser, baseURL!, code);
  try {
    for (const mode of ["standard", "competitive"] as const) {
      await changeTo(page, "epic");
      await expect(settings(guest)).toContainText(TITLES.epic, { timeout: 15_000 });
      // A third table, a seat each on different tables, and the guest as the second one's host (it is for those seated there).
      await clickStop(page, "epic:more", SCENE);
      await clickStop(page, "seat:t1s1", SCENE);
      // The guest's lobby redraws for that seat; a press on the button being redrawn is dropped.
      await expect(lobby(guest).locator('[data-key="seat:t1s1"]')).toHaveCount(0, { timeout: 15_000 });
      await clickStop(guest, "seat:t2s1", SCENE);
      await expect(lobby(guest).locator('[data-key="seat:t2s1"]').first()).toContainText("Leave", { timeout: 15_000 });
      await clickStop(page, "host:t2", SCENE);
      const people = page.locator('[data-scene="EpicSheetOverlay"] [data-stop^="row:host:t2:"]');
      await expect(people).toHaveCount(2, { timeout: 15_000 });
      await people.last().click();
      await expect.poll(() => activeScenes(page)).not.toContain("EpicSheetOverlay");

      await changeTo(page, mode);
      await expect(settings(guest)).toContainText(TITLES[mode], { timeout: 15_000 });
      // Both still hold the seat they had: each one's own reads Leave.
      await expect(lobby(page).locator('[data-key="seat:t1s1"]').first()).toContainText("Leave", { timeout: 15_000 });
      await expect(lobby(guest).locator('[data-key="seat:t2s1"]').first()).toContainText("Leave", { timeout: 15_000 });
      await clickStop(guest, "seat:t2s1", SCENE);
      await clickStop(page, "seat:t1s1", SCENE);
    }
  } finally {
    await guest.context().close();
  }
});

test("Epic and Competitive change to a campaign, and the campaign changes back", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the same presses as the phone's above");
  test.setTimeout(240_000);
  await named(page, "Mara");
  // A run on this device's shelf to pick.
  await page.goto("/?screen=shadowland-dossier&fresh=1");
  await waitForScene(page, "CampaignBriefing", 60_000);
  await settle(page);
  await hostRoom(page);
  for (const mode of ["epic", "competitive"] as const) {
    await changeTo(page, mode);
    await clickStop(page, "epicmode:change", SCENE);
    await waitForScene(page, PICKER, 15_000);
    await clickStop(page, "mode:campaign", PICKER);
    await clickStop(page, "play", PICKER);
    await waitForScene(page, "RoomRunPickerOverlay", 15_000);
    const run = page.locator('[data-scene="RoomRunPickerOverlay"] [data-stop^="run:"]').first();
    await expect(run).toBeVisible({ timeout: 15_000 });
    await run.click();
    await expect.poll(() => activeScenes(page), { timeout: 30_000 }).not.toContain("RoomRunPickerOverlay");
    await expect(settings(page).locator(".mode-title")).toHaveText(TITLES.campaign, { timeout: 15_000 });
    await clickStop(page, "epicmode:change", SCENE);
    await waitForScene(page, PICKER, 15_000);
    await clickStop(page, "mode:standard", PICKER);
    await clickStop(page, "play", PICKER);
    await expect(settings(page).locator(".mode-title")).toHaveText(TITLES.standard, { timeout: 15_000 });
  }
});
