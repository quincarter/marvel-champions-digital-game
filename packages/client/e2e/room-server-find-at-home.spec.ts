import { expect, test } from "@playwright/test";
import { homeServerAnnouncement } from "@mc/sync-worker/lan-protocol";
import { trackPageErrors } from "./helpers.js";
import { desktopShell, hosted, player } from "./room-server-helpers.js";
import { clickStop, routeStops, waitForScene } from "./wave6-helpers-a.js";

/**
 * Find on home network (#1454): a self-hosted server that answers games on its network shows up in the desktop app's LAN
 * games by itself; Use asks for its password, and from then on Play online is on that server. The server is the real one;
 * only the app's shell, which asks the network, is stood in for.
 */
test("a room server on the network is listed in Play online, and Use takes its password and keeps it", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "a desktop app");
  test.setTimeout(120_000);
  const server = await hosted(baseURL!, "friday night", { name: "Basement" });
  await server.listRoom("Mara");
  const page = await player(browser, baseURL!, "Ava");
  const errors = trackPageErrors(page);
  const port = Number(new URL(server.address).port);
  const text = homeServerAnnouncement({ id: "e2e-home-server", port, version: "e2e", name: "Basement", addresses: [] });
  await desktopShell(page, () => [{ address: "127.0.0.1", text }]);
  try {
    await page.goto("/online");
    await waitForScene(page, "Online", 60_000);
    const [lan, live] = [page.locator("mc-online-live").first(), page.locator("mc-online-live").last()];
    const use = page.locator('mc-online-live [data-stop^="lan-server:"]');
    await expect(use).toHaveCount(1, { timeout: 15_000 });
    await expect(lan).toContainText("Basement");
    await expect(lan).toContainText("Needs its password");
    const stops = (await routeStops(page, "Online"))?.stops.map(({ key }) => key) ?? [];
    expect(stops).toContain(`lan-server:${server.address}`);

    await use.click();
    const dialog = page.locator("mc-room-server-dialog");
    await expect(dialog).toContainText("This room server is on your network.");
    await expect(dialog).toContainText("Found Basement");
    await dialog.locator('input[type="password"]').fill("friday night");
    await clickStop(page, "save", "RoomServerOverlay");
    await expect(dialog).toHaveCount(0);

    await expect(live).toContainText("Mara", { timeout: 15_000 });
    await expect(use, "it is the one in use").toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await server.stop();
    await page.context().close();
  }
});
