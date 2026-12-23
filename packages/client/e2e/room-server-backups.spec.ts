import { expect, test } from "@playwright/test";
import { browse, button, panelServer, signIn } from "./room-server-panel-helpers.js";

/**
 * The rooms' backups in a self-hosted server's panel (#1454). The server is the one-file build (`packages/room-server`),
 * run as an owner runs it with `ADMIN_PORT` set. The owner backs up a room, downloads the file, and restores it once
 * another room has opened: the dialog names both rooms, a no changes nothing, and a yes leaves only the first. Then the
 * same file is restored on another server, as when the rooms move to a new machine.
 */

const OWNER_PASSWORD = "four random words here";
const PLAYERS_PASSWORD = "open sesame please";

/** Opens a room, as a player's game does, and answers its code. */
async function openRoom(players: string): Promise<string> {
  const post = async (path: string, body: object, token = ""): Promise<Record<string, string>> => {
    const answer = await fetch(`${players}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    if (!answer.ok) throw new Error(`${path}: ${answer.status} ${await answer.text()}`);
    return (await answer.json()) as Record<string, string>;
  };
  const { token } = await post("/access", { password: PLAYERS_PASSWORD });
  return (await post("/room", { lobby: true }, token)).code!;
}

test("an owner backs the rooms up, downloads the file and puts it back", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "a desktop context of its own");
  test.setTimeout(240_000);
  const server = await panelServer({ SERVER_PASSWORD: PLAYERS_PASSWORD });
  const page = await browse(browser);
  try {
    await signIn(page, server.address, "admin", server.password, OWNER_PASSWORD);
    await button(page, "Skip setup").click();
    await page.getByRole("link", { name: "Content", exact: true }).click();

    const storage = page.locator("mc-admin-storage");
    await button(page, "Back up now").click();
    await expect(storage).toContainText("there is nothing to back up");

    const first = await openRoom(server.players);
    const rooms = storage.locator(".rooms");
    await expect(rooms).toContainText(first, { timeout: 30_000 });
    await button(page, "Back up now").click();
    await expect(storage).toContainText("The rooms are backed up.");
    const downloading = page.waitForEvent("download");
    await storage
      .locator(".backups")
      .getByRole("button", { name: /^Download the backup from/ })
      .click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^rooms-\w+\.mcrooms$/);
    const file = info.outputPath("rooms.mcrooms");
    await download.saveAs(file);

    const second = await openRoom(server.players);
    await expect(rooms).toContainText(second, { timeout: 30_000 });
    const dialog = page.locator("mc-admin-dialog");
    const pick = storage.locator('input[type="file"]');
    await pick.setInputFiles(file);
    await expect(dialog).toContainText("Replace every room?");
    await expect(dialog).toContainText(first);
    await expect(dialog).toContainText(second);
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rooms).toContainText(second);

    await pick.setInputFiles(file);
    await dialog.getByRole("button", { name: "Replace every room", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(storage).toContainText("The rooms are back as they were");
    await expect(rooms).toContainText(first);
    await expect(rooms).not.toContainText(second);

    await pick.setInputFiles({ name: "holiday.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a backup") });
    await expect(storage).toContainText("That file is not a backup of a room server.");
    await expect(dialog).toHaveCount(0);

    const newer = await panelServer({ SERVER_PASSWORD: "another password" });
    const there = await browse(browser);
    try {
      await signIn(there, newer.address, "admin", newer.password, OWNER_PASSWORD);
      await button(there, "Skip setup").click();
      await there.getByRole("link", { name: "Content", exact: true }).click();
      await there.locator('mc-admin-storage input[type="file"]').setInputFiles(file);
      await expect(there.locator("mc-admin-dialog")).toContainText("It is from another server.");
      await button(there, "Replace every room").click();
      await expect(there.locator("mc-admin-storage .rooms")).toContainText(first);
    } finally {
      await there.context().close();
      await newer.stop();
    }
  } finally {
    await page.context().close();
    await server.stop();
  }
});
