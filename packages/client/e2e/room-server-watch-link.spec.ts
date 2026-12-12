import { expect, test, type Page } from "@playwright/test";
import { activeScenes, trackPageErrors, waitForText } from "./helpers.js";
import {
  dialog,
  hosted,
  player,
  reachWatchedBoard,
  typePassword,
  useServer,
  watchableGame,
  watchLink,
} from "./room-server-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/** The desktop app could open the link too, so the page asks which before it says anything about the server. */
const appOffered = (page: Page) =>
  waitForText(page, "watch in the desktop app or here", { sceneKey: "Boot", timeoutMs: 60_000 });
const continueHere = async (page: Page): Promise<void> => {
  await appOffered(page);
  await clickStop(page, "replay-link-action", "Boot");
};

/**
 * A watch link to a game on a self-hosted server (#1456), opened by someone who has never used that server. The link
 * says which server it is; the question comes up over the link's own loading screen, and the game opens behind it. The
 * server is the real one (`packages/room-server`) and the link is the one the host's game shares.
 */
test("a watch link asks about its server and the password on the spot, then opens the game", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const server = await hosted(new URL(baseURL!).origin, "friday night");
  const host = await player(browser, baseURL!, "Mara");
  const watcher = await player(browser, baseURL!, "Ava");
  const errors = trackPageErrors(watcher);
  try {
    await useServer(host, server.address, "friday night");
    await watchableGame(host);
    const link = await watchLink(host);

    // Backing out goes to the menu, and this device's rooms stay where they were.
    await watcher.goto(link);
    // For a home server the app is the only way in, so its button stays until the player goes on here.
    await appOffered(watcher);
    await watcher.waitForTimeout(4_000);
    await expect(dialog(watcher)).toHaveCount(0);
    await continueHere(watcher);
    await expect(dialog(watcher)).toContainText("someone's own server", { timeout: 60_000 });
    await expect(dialog(watcher).locator('[data-stop="field"] input')).toHaveValue(server.address);
    await watcher.keyboard.press("Escape");
    await waitForScene(watcher, "Title", 30_000);
    await expect(dialog(watcher)).toHaveCount(0);
    expect(new URL(watcher.url()).search).not.toContain("watching");

    // The link again, as a fresh visit.
    await watcher.goto("/");
    await watcher.goto(link);
    await continueHere(watcher);
    await typePassword(watcher, "friday night");
    await reachWatchedBoard(watcher);

    // The server is this device's now: a reload opens the game with nothing asked.
    await watcher.reload();
    await reachWatchedBoard(watcher);

    // With a new password since, the same reload asks for that alone.
    await server.restart("saturday night");
    await typePassword(host, "saturday night");
    await watcher.reload();
    await continueHere(watcher);
    await expect(dialog(watcher)).toContainText("needs its password", { timeout: 60_000 });
    expect(await activeScenes(watcher)).not.toContain("Board");
    await typePassword(watcher, "saturday night");
    await reachWatchedBoard(watcher);
    expect(errors).toEqual([]);
  } finally {
    await watcher.context().close();
    await host.context().close();
    await server.stop();
  }
});
