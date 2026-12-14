import { expect, test } from "@playwright/test";
import { hosted, player, useServer } from "./room-server-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/**
 * A self-hosted server whose owner turned its Live now list off (#1454, Network in its admin panel): nobody sees a room in
 * the list, and a host's own switch is off and says why. Rooms still open and work.
 */

const PASSWORD = "friday night";

test("a server that does not list rooms says so where a host would list one", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "one desktop context; the phone's row is covered by the unit tests");
  test.setTimeout(120_000);
  const server = await hosted(new URL(baseURL!).origin, PASSWORD);
  const host = await player(browser, baseURL!, "Mara");
  try {
    await server.listRoom("Jonas");
    await useServer(host, server.address, PASSWORD);
    await expect(host.locator("body")).toContainText("Jonas", { timeout: 30_000 });
    server.listsRooms(false);
    await expect(host.locator("body")).not.toContainText("Jonas", { timeout: 30_000 });

    await clickStop(host, "host", "Online");
    await waitForScene(host, "RoomLobby", 60_000);
    const listed = host.locator('mc-button[data-key="listed"]');
    await expect(listed).toContainText("Show in Live now", { timeout: 30_000 });
    await expect(listed).toHaveAttribute("disabled", "");
  } finally {
    await host.context().close();
    await server.stop();
  }
});
