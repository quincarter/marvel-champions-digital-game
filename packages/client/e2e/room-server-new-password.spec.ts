import { expect, test, type Browser, type Page } from "@playwright/test";
import { activeScenes, clickText, pressAt, waitFor } from "./helpers.js";
import { hosted } from "./room-server-helpers.js";
import { clickStop, installWave6Helpers, routeStops, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { declineMulligans, quietGuide } from "./wave6-helpers-b.js";

/**
 * A self-hosted server gets a new password in the middle of a game (#1457). The server is the real one
 * (`packages/room-server`), stopped and started again on the same data, as `docker compose up -d` does. Both are
 * asked over the board: the guest types it there and then; the host cancels, asks for it again from Pause, and reloads with
 * the question still open. Both are in the same room and the same game after it. Someone who watches a game has no
 * pause menu: after Cancel their playback bar asks, in the place of Go live.
 */

const FIRST = "friday night";
const SECOND = "saturday night";

async function player(browser: Browser, baseURL: string, name: string): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  await page.addInitScript((onlineName) => {
    const stored = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
    const settings = { version: 1, villainAutoAdvance: "on", flipEncounterCards: false, holdEncounterCards: false };
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, ...stored, onlineName }));
  }, name);
  return page;
}

const dialog = (page: Page) => page.locator("mc-room-server-dialog");

async function typePassword(page: Page, password: string): Promise<void> {
  const field = dialog(page).locator('[data-stop="password"] input');
  await expect(field).toBeVisible({ timeout: 30_000 });
  await field.fill(password);
  await field.press("Enter");
  await expect(dialog(page)).toHaveCount(0);
}

async function useServer(page: Page, address: string): Promise<void> {
  await page.goto("/?screen=online");
  await waitForScene(page, "Online", 30_000);
  await page.locator('[data-scene="Online"] [data-stop="server"]').click();
  await dialog(page).locator('[data-stop="custom"]').click();
  await dialog(page).locator('[data-stop="field"] input').fill(address);
  await dialog(page).locator('[data-stop="check"]').click();
  await typePassword(page, FIRST);
}

const waitForLine = (page: Page, line: RegExp, label: string): Promise<true> =>
  waitFor(
    async () =>
      (await visibleTexts(page)).some((t) => t.scene === "Board" && line.test(t.text.replace(/^[^\w]+/, "").trim()))
        ? true
        : null,
    label,
    45_000,
  );

const roomParam = (page: Page): Promise<string | null> =>
  page.evaluate(() => new URLSearchParams(location.search).get("room"));

/** A player's own address has no dev jump in it, and a reload would follow the jump instead of the room. */
const dropDevJump = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const params = new URLSearchParams(location.search);
    for (const key of ["screen", "name", "setup", "code"]) params.delete(key);
    history.replaceState(null, "", `${location.pathname}?${params}`);
  });

test("a new password in the middle of a game is asked for, and both players come back to it", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const server = await hosted(new URL(baseURL!).origin, FIRST);
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    await useServer(host, server.address);
    await useServer(guest, server.address);
    await host.goto("/?screen=room-play-host&name=Mara&setup=1");
    const code = await waitFor(
      async () => (await host.evaluate(() => (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode)) ?? null,
      "the room code",
      60_000,
    );
    await guest.goto(`/?screen=room-play-guest&code=${code}&name=Ava`);
    for (const page of [host, guest]) {
      await waitForScene(page, "SetupDeal", 60_000);
      await clickText(page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45_000 });
    }
    for (const page of [host, guest]) await waitForScene(page, "Board", 60_000);
    await waitForLine(host, /^Your turn/, "the host's turn");
    await waitForLine(guest, /^Mara's turn/, "the guest seeing it");
    for (const page of [host, guest]) await dropDevJump(page);

    await guest.evaluate(() => void ((globalThis as { __never?: boolean }).__never = true));

    await server.restart(SECOND);

    // Both are asked over the board they are at; the room stays in the address.
    for (const page of [host, guest]) {
      await expect(dialog(page).locator('[data-stop="password"] input')).toBeVisible({ timeout: 60_000 });
      expect(await activeScenes(page)).toContain("Board");
      expect(await roomParam(page)).toBe(code);
    }

    // The guest types it there and is back in the game it never left.
    await typePassword(guest, SECOND);

    // The host looks at the board first: Pause asks again, and a reload still knows the room and its host.
    await dialog(host).locator('[data-stop="cancel"]').click();
    await expect(dialog(host)).toHaveCount(0);
    await host.keyboard.press("Escape");
    await waitForScene(host, "PauseOverlay", 10_000);
    await clickStop(host, "server-password", "PauseOverlay");
    await expect(dialog(host).locator('[data-stop="password"] input')).toBeVisible();
    await host.reload();
    await typePassword(host, SECOND);
    await waitForScene(host, "Board", 90_000);
    await waitForLine(host, /^Your turn/, "the host back at its turn");

    expect(await activeScenes(guest)).toContain("Board");
    await clickText(host, "End turn", { sceneKey: "Board" });
    await waitForLine(guest, /^Your turn/, "the guest's turn, after the host's move");
    expect(await guest.evaluate(() => (globalThis as { __never?: boolean }).__never), "never reloaded").toBe(true);
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});

test("a host who reloads in the lobby and gives up for now is the host again after Rejoin", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "one size is enough");
  test.setTimeout(180_000);
  const server = await hosted(new URL(baseURL!).origin, FIRST);
  const host = await player(browser, baseURL!, "Mara");
  /** What the lobby lets this player press: a guest's is another list. */
  const controls = async () => {
    await waitForScene(host, "RoomLobby", 30_000);
    return waitFor(
      async () => {
        const keys = (await routeStops(host, "RoomLobby"))?.stops.map((stop) => stop.key) ?? [];
        return keys.length > 0 ? keys : null;
      },
      "the lobby's controls",
      15_000,
    );
  };
  try {
    await useServer(host, server.address);
    await clickStop(host, "host", "Online");
    const asHost = await controls();
    const code = await waitFor(() => roomParam(host), "the room in the address", 15_000);
    await dropDevJump(host);
    await server.restart(SECOND);
    await expect(dialog(host)).toBeVisible({ timeout: 60_000 });
    await host.reload();
    await expect(dialog(host).locator('[data-stop="password"] input')).toBeVisible({ timeout: 30_000 });
    await dialog(host).locator('[data-stop="cancel"]').click();
    await expect(dialog(host)).toHaveCount(0);

    const online = host.locator('[data-scene="Online"]');
    await expect(online).toContainText("This server needs its password");
    // With the server off the network too: the sheet that waits for it is cancelled, and the way back is still there.
    const rejoin = online.getByText("Rejoin", { exact: true });
    await server.down();
    await rejoin.click();
    await host.locator('mc-rejoin-dialog [data-stop="cancel"]').click();
    await expect(host.locator("mc-rejoin-dialog")).toHaveCount(0);
    await server.restart(SECOND);
    await rejoin.click();
    await typePassword(host, SECOND);
    await expect.poll(controls, { timeout: 30_000 }).toEqual(asHost);
    expect(await roomParam(host)).toBe(code);

    // A room that has closed meanwhile is another matter than a server that is down: it is said at once, and has no row.
    await server.restartEmpty();
    await host.reload();
    await expect(online).toContainText("No open room has that code", { timeout: 20_000 });
    await expect(rejoin).toHaveCount(0);
  } finally {
    await host.context().close();
    await server.stop();
  }
});

/** The middle of a control on a watched game's playback bar. */
async function pressPlayback(page: Page, control: string): Promise<void> {
  type Box = { x: number; y: number; width: number; height: number };
  const rect = await page.evaluate(
    (id) =>
      (globalThis as unknown as { __mcReplayDebug?: { rect: (id: string) => Box | null } }).__mcReplayDebug?.rect(id) ??
      null,
    control,
  );
  if (!rect) throw new Error(`no ${control} on the playback bar`);
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
}

test("someone watching is asked too, and after Cancel finds it on the playback bar", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const server = await hosted(new URL(baseURL!).origin, FIRST);
  const host = await player(browser, baseURL!, "Mara");
  const watcher = await player(browser, baseURL!, "Ava");
  const shows = (word: string) =>
    waitFor(
      async () => ((await visibleTexts(watcher)).some((t) => t.text.trim() === word) ? true : null),
      `the watcher seeing ${word}`,
      60_000,
    );
  try {
    await useServer(host, server.address);
    await useServer(watcher, server.address);
    const room = host.waitForEvent("websocket", {
      predicate: (socket) => /\/room\/[^/]+\/ws$/.test(socket.url()),
      timeout: 60_000,
    });
    await host.goto("/?screen=board&scenario=rhino&deck=drs-protection&seed=3&watch=1");
    await waitForScene(host, "Board", 60_000);
    await declineMulligans(host);
    const id = /\/room\/([^/]+)\/ws$/.exec((await room).url())![1]!;
    await watcher.goto(`/?unlock=all#watch=${id}`);
    await waitFor(
      async () => {
        const scenes = await activeScenes(watcher);
        if (scenes.includes("Board") && scenes.includes("ReplayTransportOverlay")) return true;
        if (scenes.includes("ReplayVersus")) await watcher.keyboard.press("Space");
        return null;
      },
      "the watched board",
      60_000,
    );
    await shows("LIVE");

    await server.restart(SECOND);
    await typePassword(host, SECOND);

    await expect(dialog(watcher)).toContainText("playback bar", { timeout: 60_000 });
    // Escape closes the question, not the game under it.
    await watcher.keyboard.press("Escape");
    await expect(dialog(watcher)).toHaveCount(0);
    await shows("NEEDS PASSWORD");
    await pressPlayback(watcher, "live");
    await expect(dialog(watcher)).toBeVisible();
    await watcher.keyboard.press("Escape");
    await expect(dialog(watcher)).toHaveCount(0);
    // At the newest move the End key has nowhere to go, so it is the button's key.
    await watcher.keyboard.press("End");
    await typePassword(watcher, SECOND);
    await shows("LIVE");
    expect(await activeScenes(watcher)).toContain("Board");
  } finally {
    await watcher.context().close();
    await host.context().close();
    await server.stop();
  }
});
