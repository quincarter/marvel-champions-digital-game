import { expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { clickText, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
import { openJoinLink, test } from "./live-room-helpers.js";
import { expectFooterFits, footerFit } from "./lobby-footer-fit-helpers.js";

/**
 * The room's ready check (#1490): the host's "Ready check" in the lobby's footer asks every seated guest, who answer
 * Ready or Not yet from a toast over any screen; the host sees each answer in words on the seat rows and in a status
 * toast. The room is a real one (`live-room-helpers.ts`: the Worker's room logic behind a local server), the guest a
 * second browser context. `view/ready-toast-model.test.ts` and `scenes/room-lobby/lobby-ready.test.ts` cover the model;
 * this proves the pieces are wired end to end, and that the prompt fits a phone.
 */

const HOST_NAME = "Hosty";
const GUEST_NAME = "Guesty";
const SCENE = "RoomLobby";

const storageFor = (baseURL: string, name: string) => ({
  cookies: [],
  origins: [
    {
      origin: baseURL,
      localStorage: [
        {
          name: "mc-settings",
          value: JSON.stringify({
            version: 1,
            villainAutoAdvance: "on",
            flipEncounterCards: false,
            holdEncounterCards: false,
            onlineName: name,
          }),
        },
      ],
    },
  ],
});

interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
}

async function newPlayer(
  browser: Browser,
  baseURL: string,
  name: string,
  size: { width: number; height: number },
  phone = false,
): Promise<Player> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: size,
    ...(phone ? { hasTouch: true, isMobile: true } : {}),
    storageState: storageFor(baseURL, name),
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  return { context, page };
}

/** The ready toast's panel on a page (the chrome layer's `mc-toast`, variant `ready`; selectors pierce its shadow root). */
const toast = (page: Page): Locator => page.locator("mc-toast .panel.ready");
const answerButton = (page: Page, action: string): Locator => toast(page).locator(`[data-action="${action}"]`);

/** What the ready toast scene reports, or null while it is not up. */
const toastState = (page: Page) =>
  page.evaluate(() => {
    const game = (window as unknown as { __mcGame?: { scene: { getScene(k: string): unknown } } }).__mcGame;
    const scene = game?.scene.getScene("RoomReadyToast") as
      | { debugState(): { toast: { heading: string; detail: string | null; time: string | null } | null } }
      | null
      | undefined;
    return scene?.debugState().toast ?? null;
  });

/** The host hosts a room, a guest joins it and takes seat 1; both sit in the lobby. */
async function openRoom(
  browser: Browser,
  baseURL: string,
  guestSize: { width: number; height: number },
  phone: boolean,
): Promise<{ host: Player; guest: Player }> {
  const host = await newPlayer(browser, baseURL, HOST_NAME, { width: 1440, height: 900 });
  await host.page.goto("/?screen=online");
  await waitForScene(host.page, "Online", 30000);
  await clickStop(host.page, "host", "Online");
  await waitForScene(host.page, SCENE, 30000);
  const shown = await waitFor(
    async () => (await visibleTexts(host.page)).find((t) => /^[A-Z0-9]{3} [A-Z0-9]{3}$/.test(t.text.trim()))?.text,
    "the room code in the host's lobby",
    30000,
  );
  const guest = await newPlayer(browser, baseURL, GUEST_NAME, guestSize, phone);
  await openJoinLink(guest.page, shown.replace(/\s/g, ""));
  await waitForScene(guest.page, SCENE, 30000);
  return { host, guest };
}

const lobby = (page: Page): Locator => page.locator(`[data-scene="${SCENE}"] mc-room-lobby-page`);
const stop = (page: Page, key: string): Locator => lobby(page).locator(`[data-key="${key}"]`).first();
/** The ready word on the guest's seat row (seat 2); the host's own row (seat 1) reads Ready from the start. */
const guestSeatReady = (page: Page): Locator => lobby(page).locator(`[data-seat="s2"] .ready`).first();

/**
 * The host takes seat 1 and the guest seat 2. The host is asked only through the seats it holds (it counts as ready),
 * so a host with no seat gets no status toast: it sits at the table, as a host does.
 */
async function seatGuest(host: Page, guest: Page): Promise<void> {
  await expect(stop(host, "seat:s1")).toBeVisible({ timeout: 30000 });
  await stop(host, "seat:s1").click();
  await expect(stop(guest, "seat:s2")).toBeVisible({ timeout: 30000 });
  await stop(guest, "seat:s2").click();
  await expect(stop(host, "ready-check")).toBeVisible({ timeout: 30000 });
  await expect(stop(host, "ready-check")).toBeEnabled({ timeout: 30000 });
}

test("the host asks, a seated guest answers Ready, and the host sees it in words and 'Everyone is ready'", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts; the phone's prompt is checked below");
  test.setTimeout(240_000);
  const { host, guest } = await openRoom(browser, baseURL!, { width: 1000, height: 800 }, false);
  try {
    await seatGuest(host.page, guest.page);
    // Nothing is up before the host asks.
    expect(await toastState(guest.page)).toBeNull();

    await stop(host.page, "ready-check").click();

    // The guest is asked: a prompt with both answers, and the time running.
    await expect(answerButton(guest.page, "ready")).toBeVisible({ timeout: 30000 });
    await expect(answerButton(guest.page, "not-yet")).toBeVisible();
    const asked = await waitFor(() => toastState(guest.page), "the guest's prompt state", 15000);
    expect(asked.time).toMatch(/\d+ s left/);
    // The guest sees the same status box as the host: the count, the asker as asking, and their own row waiting.
    await expect(toast(guest.page).locator(".ready-count")).toHaveText("1 of 2 ready");
    await expect(toast(guest.page).locator(`[data-row] .who:text-is("${HOST_NAME}") + .status`)).toHaveText("Asking");
    await expect(toast(guest.page).locator(`[data-row] .who:text-is("${GUEST_NAME}") + .status`)).toHaveText("Waiting");
    // The host sees the check running on its footer.
    await expect(lobby(host.page).locator('[data-key="footer-words"]')).toContainText("1 of 2 ready");
    // Its button now reads Ask again, still whole inside the footer beside Start (#1544).
    const asking = await waitFor(
      async () => {
        const f = await footerFit(host.page);
        return f?.buttons[0]?.text === "Ask again" ? f : null;
      },
      "Ask again on the host's footer",
      15000,
    );
    expectFooterFits(asking, "running check");

    // The guest's seat row still waits (the host's own row reads Ready from the start, so it proves nothing).
    await expect(guestSeatReady(host.page)).toContainText("Waiting", { timeout: 30000 });

    await answerButton(guest.page, "ready").click();
    // Answering keeps the box up, and it moves with the answer.
    await expect(toast(guest.page).locator(".ready-count")).toHaveText("2 of 2 ready");
    await expect(toast(guest.page).locator(`[data-row] .who:text-is("${GUEST_NAME}") + .status`)).toHaveText("Ready");

    // The guest's answer reaches the host in words on the guest's seat row, and the toast ends with everyone ready.
    await expect(guestSeatReady(host.page)).toContainText("Ready", { timeout: 30000 });
    await expect(lobby(host.page).locator('[data-key="footer-words"]')).toContainText("2 of 2 ready");
    await waitFor(
      async () => ((await toastState(host.page))?.heading ?? "").includes("Everyone is ready") || null,
      "the host's ended toast",
      30000,
    );
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("a guest who is not yet ready says so, and the host cancels the check", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(240_000);
  const { host, guest } = await openRoom(browser, baseURL!, { width: 1000, height: 800 }, false);
  try {
    await seatGuest(host.page, guest.page);
    await stop(host.page, "ready-check").click();
    await expect(answerButton(guest.page, "not-yet")).toBeVisible({ timeout: 30000 });

    await answerButton(guest.page, "not-yet").click();
    await expect(guestSeatReady(host.page)).toContainText("Not yet", { timeout: 30000 });
    // The host's status toast offers Cancel; pressing it ends the check for everyone.
    await expect(answerButton(host.page, "cancel")).toBeVisible({ timeout: 30000 });
    await answerButton(host.page, "cancel").click();
    await expect(toast(guest.page)).toHaveCount(0, { timeout: 30000 });
    await expect(lobby(host.page).locator('[data-key="footer-words"]')).not.toContainText("left", { timeout: 30000 });
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("on a phone the guest's prompt fits the screen with both answers whole", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "phone", "a phone");
  test.setTimeout(240_000);
  const size = { width: 375, height: 667 };
  const { host, guest } = await openRoom(browser, baseURL!, size, true);
  try {
    await seatGuest(host.page, guest.page);
    await stop(host.page, "ready-check").click();
    await expect(answerButton(guest.page, "ready")).toBeVisible({ timeout: 30000 });
    for (const action of ["ready", "not-yet"]) {
      const box = await answerButton(guest.page, action).boundingBox();
      expect(box, `${action} is drawn`).toBeTruthy();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
    }
    const panel = await toast(guest.page).boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(size.width);
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(size.height);
    // Every part of the panel's own content sits inside it: nothing clips the buttons.
    const clipped = await toast(guest.page).evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(clipped).toBeLessThanOrEqual(1);
    await answerButton(guest.page, "ready").click();
    // The host's seat counts as ready, so the guest's Ready completes the check: the prompt turns into "Everyone is ready".
    await expect(toast(guest.page)).toContainText("Everyone is ready", { timeout: 30000 });
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

/** The pair of pages in a running game (the dev jumps `room-play-host` / `room-play-guest`, as `live-play.spec.ts`). */
async function openGame(browser: Browser, baseURL: string): Promise<{ host: Player; guest: Player }> {
  const open = async (url: string): Promise<Player> => {
    const context = await browser.newContext({
      baseURL,
      locale: "en-US",
      reducedMotion: "reduce",
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await installWave6Helpers(page);
    await quietGuide(page);
    await page.addInitScript(() =>
      localStorage.setItem(
        "mc-settings",
        JSON.stringify({ version: 1, villainAutoAdvance: "on", flipEncounterCards: false, holdEncounterCards: false }),
      ),
    );
    await page.goto(url);
    return { context, page };
  };
  const host = await open(`/?screen=room-play-host&name=${HOST_NAME}&setup=1`);
  const code = await waitFor(
    async () => (await host.page.evaluate(() => (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode)) ?? null,
    "the room code",
    60000,
  );
  const guest = await open(`/?screen=room-play-guest&code=${code}&name=${GUEST_NAME}`);
  await waitForScene(host.page, "SetupDeal", 60000);
  await clickText(host.page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45000 });
  await waitForScene(guest.page, "SetupDeal", 60000);
  await clickText(guest.page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45000 });
  await waitForScene(host.page, "Board", 60000);
  await waitForScene(guest.page, "Board", 60000);
  return { host, guest };
}

/** The host's Pause > Room > Ready check row, which asks the room. */
async function askFromPause(host: Page): Promise<void> {
  await host.keyboard.press("Escape");
  await host.getByRole("button", { name: "Room", exact: true }).first().click();
  await host.locator('[data-stop="room:ready"]').first().click();
  await host.keyboard.press("Escape");
}

/** What the scene reports, with the panel's drawn rectangle. */
const barState = async (page: Page) => {
  const state = (await toastState(page)) as {
    compact?: boolean;
    box?: { x: number; y: number; width: number; height: number };
  } | null;
  const panel = await toast(page).boundingBox();
  return { state, panel };
};

test("during a game the prompt is one line over the whose-turn row, clear of Chat and the tabs, and gives way to Pause", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts; sizes are set on the page");
  test.setTimeout(300_000);
  const { host, guest } = await openGame(browser, baseURL!);
  try {
    await askFromPause(host.page);
    await expect(answerButton(guest.page, "ready")).toBeVisible({ timeout: 30000 });

    // A desktop: the whose-turn row under the title bar (44 px each), well above the table, left of Chat.
    let { state, panel } = await barState(guest.page);
    expect(state?.compact).toBe(true);
    expect(panel!.y).toBeGreaterThanOrEqual(40);
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(92);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(1440 - 80 - 84);

    // A phone: the same row, 44 px tall, ends before the Chat button; the tab row under it is free.
    await guest.page.setViewportSize({ width: 375, height: 667 });
    await waitFor(
      async () => {
        const { panel: now } = await barState(guest.page);
        return now && now.width < 330 && now.width > 200 ? true : null;
      },
      "the phone's bar",
      15000,
    );
    ({ state, panel } = await barState(guest.page));
    expect(state?.compact).toBe(true);
    expect(panel!.height).toBeLessThanOrEqual(48);
    // Under the title bar (64 px with its log row), in the whose-turn row (44 px), above the tab row.
    expect(panel!.y).toBeGreaterThanOrEqual(60);
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(112);
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(375 - 84 - 6);
    for (const action of ["ready", "not-yet"]) {
      const box = await answerButton(guest.page, action).boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(375);
      expect(box!.height).toBeGreaterThanOrEqual(28);
    }

    // Who is ready: never open by itself; the bar's words open the box under it, over the board, and close it again.
    const bar = guest.page.locator("mc-toast .panel.ready.compact");
    const box = guest.page.locator("mc-toast .panel.ready:not(.compact)");
    await expect(box).toHaveCount(0);
    await bar.locator(".ready-text").click();
    await expect(box).toBeVisible({ timeout: 15000 });
    await expect(box.locator(".ready-row")).toHaveCount(2, { timeout: 15000 });
    await expect(box).toContainText(HOST_NAME);
    await expect(box).toContainText(GUEST_NAME);
    const barRect = (await bar.boundingBox())!;
    const boxRect = (await box.boundingBox())!;
    expect(boxRect.y).toBeGreaterThanOrEqual(barRect.y + barRect.height);
    expect(boxRect.x).toBeGreaterThanOrEqual(0);
    expect(boxRect.x + boxRect.width).toBeLessThanOrEqual(375);
    expect(boxRect.y + boxRect.height).toBeLessThanOrEqual(667 / 2 + barRect.y + barRect.height);
    // The bar still answers while the box is open; the box's x, its own key and the bar's words close it.
    await expect(answerButton(guest.page, "ready")).toBeVisible();
    await box.locator(".ready-close").click();
    await expect(box).toHaveCount(0, { timeout: 15000 });
    await guest.page.keyboard.press("u");
    await expect(box).toBeVisible({ timeout: 15000 });
    await guest.page.keyboard.press("u");
    await expect(box).toHaveCount(0, { timeout: 15000 });
    await bar.locator(".ready-text").click();
    await expect(box).toBeVisible({ timeout: 15000 });
    await bar.locator(".ready-text").click();
    await expect(box).toHaveCount(0, { timeout: 15000 });

    // The host's own status stays off Pause > Room while Pause is up, and comes back with the board.
    await expect(answerButton(host.page, "cancel")).toBeVisible({ timeout: 30000 });
    await host.page.keyboard.press("Escape");
    await expect(toast(host.page)).toHaveCount(0, { timeout: 15000 });
    await host.page.keyboard.press("Escape");
    await expect(answerButton(host.page, "cancel")).toBeVisible({ timeout: 15000 });

    // The host puts the bar away with its x: the check keeps running (the guest is still asked).
    await toast(host.page).locator(".ready-close").click();
    await expect(toast(host.page)).toHaveCount(0, { timeout: 15000 });
    await expect(answerButton(guest.page, "ready")).toBeVisible();
    // A guest's bar has no x until they answer; once they have, the x puts it away.
    await expect(toast(guest.page).locator(".ready-close")).toHaveCount(0);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("single player and offline play never fetch the ready check's scene", async ({ page }) => {
  await installWave6Helpers(page);
  const requested: string[] = [];
  page.on("request", (request) => {
    if (/room-ready-toast/.test(request.url())) requested.push(request.url());
  });
  await page.goto("/");
  await waitForScene(page, "Title", 30000);
  await page.waitForTimeout(1500);
  expect(requested).toEqual([]);
});
