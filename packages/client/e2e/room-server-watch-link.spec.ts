import { expect, test } from "@playwright/test";
import { activeScenes, trackPageErrors } from "./helpers.js";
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
import { waitForScene } from "./wave6-helpers-a.js";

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
    await expect(dialog(watcher)).toContainText("someone's own server", { timeout: 60_000 });
    await expect(dialog(watcher).locator('[data-stop="field"] input')).toHaveValue(server.address);
    await watcher.keyboard.press("Escape");
    await waitForScene(watcher, "Title", 30_000);
    await expect(dialog(watcher)).toHaveCount(0);
    expect(new URL(watcher.url()).search).not.toContain("watching");

    // The link again, as a fresh visit.
    await watcher.goto("/");
    await watcher.goto(link);
    await typePassword(watcher, "friday night");
    await reachWatchedBoard(watcher);

    // The server is this device's now: a reload opens the game with nothing asked.
    await watcher.reload();
    await reachWatchedBoard(watcher);

    // With a new password since, the same reload asks for that alone.
    await server.restart("saturday night");
    await typePassword(host, "saturday night");
    await watcher.reload();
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
