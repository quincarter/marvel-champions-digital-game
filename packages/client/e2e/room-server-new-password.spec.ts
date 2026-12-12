import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { serverPassword } from "../../room-server/src/access.js";
import { createRoomServer, type RoomServer } from "../../room-server/src/server.js";
import { activeScenes, clickText, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * A self-hosted server gets a new password in the middle of a game (#1457). The server is the real one
 * (`packages/room-server`), stopped and started again on the same data, as `docker compose up -d` does. Both are
 * asked over the board: the guest types it there and then; the host cancels, asks for it again from Pause, and reloads with
 * the question still open. Both are in the same room and the same game after it.
 */

const FIRST = "friday night";
const SECOND = "saturday night";

interface Hosted {
  readonly address: string;
  restart(password: string): Promise<void>;
  stop(): Promise<void>;
}

async function hosted(origin: string): Promise<Hosted> {
  const dir = mkdtempSync(join(tmpdir(), "mc-room-server-"));
  let server: RoomServer;
  let port = 0;
  const start = async (password: string): Promise<void> => {
    const access = serverPassword(join(dir, "access.json"), password);
    server = createRoomServer({ access, database: join(dir, "rooms.sqlite"), allowedOrigins: origin, log: () => {} });
    port = await server.listen(port, "127.0.0.1");
  };
  await start(FIRST);
  return {
    address: `http://127.0.0.1:${port}`,
    restart: async (password) => {
      await server.close();
      await start(password);
    },
    stop: async () => {
      await server.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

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
  const server = await hosted(new URL(baseURL!).origin);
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
