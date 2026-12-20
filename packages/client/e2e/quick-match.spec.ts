import { expect, test, type Page } from "@playwright/test";
import { hosted, player, useServer } from "./room-server-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/**
 * Quick match on Play online (#1599), against the real self-hosted server (`packages/room-server`): a player's picks find
 * a seat in the best open room, no fit offers to host one, and offline says it needs the internet.
 */

const PASSWORD = "friday night";

const quick = (page: Page) => page.locator("mc-online-quick").last();
const confirmOn = (page: Page) => page.locator('[data-scene="EndTurnConfirmOverlay"]');

/** Opens the Quick match form and picks a scenario by searching for it (null: Any). */
async function openForm(page: Page, scenario: string | null): Promise<void> {
  const panel = quick(page);
  await panel.locator('[data-stop="quick"]').click();
  if (scenario) {
    await panel.locator('[data-stop="quick-search"] input').fill(scenario);
    await panel.locator(`[data-stop="quick:scenario:${scenario}"]`).click();
  }
}

test("Quick match seats a player in the open room that fits their picks", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(180_000);
  const server = await hosted(new URL(baseURL!).origin, PASSWORD);
  const host = await player(browser, baseURL!, "Jonas");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    // A real host lists a Standard room (so it names this build, which Quick match requires of a room).
    await useServer(host, server.address, PASSWORD);
    await clickStop(host, "host", "Online");
    await waitForScene(host, "RoomLobby", 60_000);
    const listed = host.locator('mc-button[data-key="listed"]');
    await expect(listed).toBeVisible({ timeout: 30_000 });
    await expect(listed).toContainText(/Show in Live now|Shown in Live now/, { timeout: 30_000 });
    await expect(host.locator('[data-scene="RoomLobby"] [data-person]', { hasText: "Jonas" })).toBeVisible({
      timeout: 30_000,
    });
    if ((await listed.getAttribute("aria-label")) === "Show in Live now") await clickStop(host, "listed", "RoomLobby");
    await expect(listed).toContainText("Shown in Live now", { timeout: 15_000 });

    await useServer(guest, server.address, PASSWORD);
    await expect(guest.locator("mc-online-live").last()).toContainText("Jonas", { timeout: 30_000 });
    await openForm(guest, null);
    await quick(guest).locator('[data-stop="quick:kind:standard"]').click();
    await quick(guest).locator('[data-stop="quick-go"]').click();

    await waitForScene(guest, "RoomLobby", 60_000);
    // The seat is the guest's own: their name sits in the lobby's list, on the host's screen too.
    await expect(guest.locator('[data-scene="RoomLobby"] [data-person]', { hasText: "Ava" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(host.locator('[data-scene="RoomLobby"] [data-person]', { hasText: "Ava" })).toBeVisible({
      timeout: 30_000,
    });
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});

test("with no fitting room Quick match offers to host one, and the room is then found", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "three desktop contexts");
  test.setTimeout(180_000);
  const server = await hosted(new URL(baseURL!).origin, PASSWORD);
  const mara = await player(browser, baseURL!, "Mara");
  const ava = await player(browser, baseURL!, "Ava");
  try {
    await server.listRoom("Jonas", { scenario: { id: "klaw", name: "Klaw" }, difficulty: "standard", lang: "en" });
    await useServer(mara, server.address, PASSWORD);
    await openForm(mara, "rhino");
    await quick(mara).locator('[data-stop="quick-go"]').click();

    await expect(confirmOn(mara)).toContainText("No open room fits", { timeout: 30_000 });
    await clickStop(mara, "ok", "EndTurnConfirmOverlay");
    await waitForScene(mara, "RoomLobby", 60_000);
    await expect(mara.locator('[data-scene="RoomLobby"] [data-person]', { hasText: "Mara" })).toBeVisible({
      timeout: 30_000,
    });

    // The room Mara hosts is open to a Quick match of the same picks (it names its plan once the host has set it).
    await useServer(ava, server.address, PASSWORD);
    await openForm(ava, null);
    await quick(ava).locator('[data-stop="quick-go"]').click();
    await waitForScene(ava, "RoomLobby", 60_000);
    await expect(ava.locator('[data-scene="RoomLobby"] [data-person]', { hasText: "Mara" })).toBeVisible({
      timeout: 30_000,
    });
  } finally {
    await ava.context().close();
    await mara.context().close();
    await server.stop();
  }
});

test("Quick match says it needs the internet when the device is offline", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "one desktop context");
  test.setTimeout(120_000);
  const page = await player(browser, baseURL!, "Mara");
  // A server out on the internet (an address on the player's own network needs none, so a local one would not do).
  await page.addInitScript(() => {
    const stored = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
    localStorage.setItem("mc-settings", JSON.stringify({ ...stored, roomServer: "https://rooms.example.com" }));
  });
  try {
    await page.goto("/?screen=online");
    await waitForScene(page, "Online", 30_000);
    await openForm(page, null);
    await page.context().setOffline(true);
    await quick(page).locator('[data-stop="quick-go"]').click();
    await expect(page.locator("body")).toContainText("Quick match needs the internet.", { timeout: 15_000 });
  } finally {
    await page.context().close();
  }
});
