import { expect, test, type Page } from "@playwright/test";
import { defaultDeps, handleRequest } from "@mc/sync-worker/handler";
import { makeEnv } from "@mc/sync-worker/test-support";
import { deriveCredentials } from "../src/sync/sync-credentials.js";
import { ServerPasses } from "../../room-server/src/server-passes.js";
import { activeScenes, clickText, pressKey, settle, trackPageErrors, waitFor } from "./helpers.js";
import { dialog, hosted, player, typePassword, useServer } from "./room-server-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";
import { storedSyncCode, SYNC, SYNC_DATA, syncStop, waitForSyncText } from "./sync-ui-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/**
 * A self-hosted server that asks players for a recovery code or an account (#1454). Both ends are the real ones: the room
 * server (`packages/room-server`), and the official service's own code (`packages/sync-worker`) answering for the address
 * the e2e build has for it. `SHOT_DIR` saves the dialog at every size.
 */

const SHOTS = process.env.SHOT_DIR ?? "";
const SERVER_ID = "5e".repeat(16);
const PASSWORD = "friday night";

/** The official service: for the game at `SYNC`, and for the room server to ask for its key. */
function officialService() {
  const env = makeEnv({ ACCOUNTS_ENABLED: "true", ACCOUNT_KEY_SECRET: "e2e only ".repeat(5) });
  const answer = (request: Request) => handleRequest(request, env, defaultDeps);
  const seen: string[] = [];
  return {
    seen,
    passes: new ServerPasses({ id: SERVER_ID, service: SYNC, fetch: (url) => answer(new Request(url as string)) }),
    install: (page: Page) =>
      page.route(`${SYNC}/**`, async (route) => {
        const asked = route.request();
        const body = asked.postDataBuffer();
        seen.push(`${asked.method()} ${new URL(asked.url()).pathname.replace(/[0-9a-f]{32}/, "<space>")}`);
        const response = await answer(
          new Request(asked.url(), {
            method: asked.method(),
            headers: await asked.allHeaders(),
            ...(body ? { body: new Uint8Array(body) } : {}),
          }),
        );
        await route.fulfill({
          status: response.status,
          headers: { ...Object.fromEntries(response.headers), "access-control-allow-origin": "*" },
          body: Buffer.from(await response.arrayBuffer()),
        });
      }),
  };
}

const stop = (page: Page, key: string) => dialog(page).locator(`[data-stop="${key}"]`);

/** From the dialog to Cloud sync, through setting it up, and back. */
async function setUpCode(page: Page): Promise<void> {
  await stop(page, "code").click();
  await waitForScene(page, SYNC_DATA, 30_000);
  await expect(dialog(page)).toBeHidden();
  await syncStop(page, SYNC_DATA, "sync:setup");
  await clickStop(page, "sync:setup", SYNC_DATA);
  await waitForSyncText(page, "Your recovery code");
  await waitFor(async () => storedSyncCode(page), "the code is saved");
  await syncStop(page, SYNC_DATA, "ack");
  await clickStop(page, "ack", SYNC_DATA);
  await waitForSyncText(page, "Status: Synced");
  // The screen takes no press in its first half second.
  await settle(page, { quietMs: 700, maxMs: 4000 });
  await pressKey(page, "Escape");
}

async function checkServer(page: Page, address: string): Promise<void> {
  await page.goto("/?screen=online");
  await waitForScene(page, "Online", 30_000);
  await page.locator('[data-scene="Online"] [data-stop="server"]').click();
  await stop(page, "custom").click();
  await dialog(page).locator('[data-stop="field"] input').fill(address);
  await stop(page, "check").click();
}

test("a player without a recovery code sets one up on the way in, and the server takes it", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "a desktop context");
  test.setTimeout(180_000);
  const official = officialService();
  const asks = { join: "code", passes: official.passes, name: "Friday Game Night" } as const;
  const server = await hosted(new URL(baseURL!).origin, PASSWORD, asks);
  const page = await player(browser, baseURL!, "Sam");
  const errors = trackPageErrors(page);
  await page.addInitScript(() => localStorage.setItem("mcsync.prompted", "1"));
  await official.install(page);
  try {
    await checkServer(page, server.address);
    await expect(dialog(page)).toContainText("This server checks who joins", { timeout: 30_000 });
    await expect(dialog(page)).toContainText("This device has neither yet.");
    await expect(stop(page, "password"), "nothing to type before that").toHaveCount(0);
    await shotAtSizes(page, SHOTS, "who-can-join-needs-code");

    await setUpCode(page);

    // Back on the dialog, which asked the server again by itself.
    await expect(stop(page, "password")).toBeVisible({ timeout: 30_000 });
    await expect(dialog(page)).toContainText("The official service confirms that you have a recovery code.");
    await expect(dialog(page)).toContainText("They never see your email, password or recovery code.");
    await shotAtSizes(page, SHOTS, "who-can-join-password");

    const sent = page.waitForRequest((request) => request.url() === `${server.address}/access`);
    await stop(page, "password").locator("input").fill(PASSWORD);
    await stop(page, "password").locator("input").press("Enter");
    const { pass, ...rest } = (await sent).postDataJSON() as { pass: string; password: string };
    expect(rest).toEqual({ password: PASSWORD });
    const said = JSON.parse(Buffer.from(pass.split(".")[1]!, "base64url").toString()) as object;
    expect(Object.keys(said).sort(), "what the server is told").toEqual(["expiresAt", "id", "player", "server", "via"]);
    const { spaceId, token } = await deriveCredentials((await storedSyncCode(page))!);
    for (const secret of [await storedSyncCode(page), spaceId, token])
      expect(JSON.stringify(said)).not.toContain(secret);
    await expect(dialog(page)).toHaveCount(0);
    expect(official.seen).toContain("POST /sync/<space>/server-pass");

    // Let in: the server takes this device's token from now on.
    await checkServer(page, server.address);
    await expect(dialog(page)).toContainText("Found Friday Game Night", { timeout: 30_000 });
    await expect(stop(page, "password")).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await page.context().close();
    await server.stop();
  }
});

test("a server that wants an account does not take a recovery code for one", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "a desktop context");
  const official = officialService();
  const server = await hosted(new URL(baseURL!).origin, PASSWORD, { join: "account", passes: official.passes });
  const page = await player(browser, baseURL!, "Sam");
  await page.addInitScript(() => {
    localStorage.setItem("mcsync.prompted", "1");
    localStorage.setItem("mcsync.code", "ABCDEFGHJKMNPQRSTUVWXYZ23");
  });
  await official.install(page);
  try {
    await checkServer(page, server.address);
    await expect(dialog(page)).toContainText(
      "It lets you in with an account. This device isn't signed in to one yet.",
      { timeout: 30_000 },
    );
    await expect(stop(page, "password")).toHaveCount(0);
    await expect(stop(page, "code")).toHaveCount(0);
    await expect(stop(page, "save")).toHaveAttribute("disabled", /.*/);
    await shotAtSizes(page, SHOTS, "who-can-join-needs-account");
  } finally {
    await page.context().close();
    await server.stop();
  }
});

test("a server that starts asking in the middle of a game has both players prove it, and the game goes on", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const official = officialService();
  const server = await hosted(new URL(baseURL!).origin, PASSWORD, { join: "name", passes: official.passes });
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  const pages = [host, guest];
  try {
    for (const page of pages) {
      await page.addInitScript(() => localStorage.setItem("mcsync.prompted", "1"));
      await official.install(page);
      await useServer(page, server.address, PASSWORD);
    }
    await host.goto("/?screen=room-play-host&name=Mara&setup=1");
    const code = await waitFor(
      async () => (await host.evaluate(() => (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode)) ?? null,
      "the room code",
      60_000,
    );
    await guest.goto(`/?screen=room-play-guest&code=${code}&name=Ava`);
    for (const page of pages) {
      await waitForScene(page, "SetupDeal", 60_000);
      await clickText(page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45_000 });
    }
    for (const page of pages) await waitForScene(page, "Board", 60_000);

    server.asksFor("code");
    for (const page of pages) {
      await expect(dialog(page)).toContainText("This server checks who joins", { timeout: 60_000 });
      await setUpCode(page);
      await typePassword(page, PASSWORD);
      expect(await activeScenes(page)).toContain("Board");
    }
    await waitFor(
      async () => {
        const people = (await server.admin().rooms())[0]?.people ?? [];
        return people.length === 2 && people.every((each) => each.via === "code") ? true : null;
      },
      "both are back in the room, vouched for",
      60_000,
    );

    const [room] = await server.admin().rooms();
    const ava = room!.people.find((each) => each.name === "Ava")!;
    await server.admin().removePerson(room!.id, ava.id, { scope: "server", by: "quin" });
    await expect(guest.locator('[data-scene="OptionNoticeOverlay"]')).toContainText("removed you from this room", {
      timeout: 30_000,
    });
  } finally {
    for (const page of pages) await page.context().close();
    await server.stop();
  }
});
