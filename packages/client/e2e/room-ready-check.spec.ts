import { expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
import { openJoinLink, test } from "./live-room-helpers.js";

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
    // The host sees the check running on its footer.
    await expect(lobby(host.page).locator('[data-key="footer-words"]')).toContainText("1 of 2 ready");

    await answerButton(guest.page, "ready").click();

    // The guest's answer reaches the host in words on the seat rows, and the toast ends with everyone ready.
    await expect(lobby(host.page)).toContainText("Ready", { timeout: 30000 });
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
    await expect(lobby(host.page)).toContainText("Not yet", { timeout: 30000 });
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
