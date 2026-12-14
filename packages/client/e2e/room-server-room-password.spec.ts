import { expect, test, type Page } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { openJoinLink } from "./live-room-helpers.js";
import { hosted, player, useServer } from "./room-server-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/**
 * An admin of a self-hosted server names a room and gives it a password (#1454). The server is the real one
 * (`packages/room-server`), and the spec acts through what the admin panel's `PATCH /api/rooms/<id>` ends in
 * (`RoomAdmin.rename` / `setPassword`). The host sees the name and a lock in the lobby; a new guest is asked for the
 * password, told when it is wrong, and comes in with the right one; one who cancels is out.
 */

const SERVER_PASSWORD = "friday night";
const ROOM_PASSWORD = "open sesame";

const codeOf = (host: Page): Promise<string> =>
  waitFor(() => host.evaluate(() => new URLSearchParams(location.search).get("room")), "the room's code", 60_000);

const asking = (page: Page) => page.locator("mc-online-name-dialog");

test("a locked room asks a new guest for its password, and the lobby shows its name and lock", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(240_000);
  const server = await hosted(new URL(baseURL!).origin, SERVER_PASSWORD);
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    await useServer(host, server.address, SERVER_PASSWORD);
    await useServer(guest, server.address, SERVER_PASSWORD);
    await clickStop(host, "host", "Online");
    await waitForScene(host, "RoomLobby", 60_000);
    const code = await codeOf(host);
    const [room] = await server.admin().rooms();

    // Named, with no password yet: the header says so, and nothing is asked of a guest.
    expect(await server.admin().rename(room!.id, "Friday night")).toBe(true);
    await expect(host.locator('mc-lobby-header [data-key="room-name"]')).toHaveText("Friday night", {
      timeout: 30_000,
    });
    await expect(host.locator('mc-lobby-header [data-key="room-lock"]')).toHaveCount(0);

    expect(await server.admin().setPassword(room!.id, ROOM_PASSWORD)).toBe(true);
    await expect(host.locator('mc-lobby-header [data-key="room-lock"]')).toContainText("Password", {
      timeout: 30_000,
    });
    // The host is already in: nothing is asked of it.
    await expect(asking(host)).toHaveCount(0);

    // A guest who comes in new is asked, told when the password is wrong, and let in with the right one.
    await openJoinLink(guest, code);
    await expect(asking(guest)).toContainText("This room has a password", { timeout: 60_000 });
    const field = asking(guest).locator('[data-stop="field"] input');
    await expect(field).toHaveAttribute("type", "password");
    await field.fill("not it");
    await field.press("Enter");
    await expect(asking(guest)).toContainText("That password isn't right", { timeout: 30_000 });
    await asking(guest).locator('[data-stop="field"] input').fill(ROOM_PASSWORD);
    await asking(guest).locator('[data-stop="field"] input').press("Enter");
    await waitForScene(guest, "RoomLobby", 60_000);
    await expect(guest.locator('mc-lobby-header [data-key="room-name"]')).toHaveText("Friday night");
    await expect(guest.locator('mc-lobby-header [data-key="room-lock"]')).toBeVisible();

    // The password is kept in memory only.
    const kept = await guest.evaluate(
      (secret) => [localStorage, sessionStorage].some((store) => JSON.stringify({ ...store }).includes(secret)),
      ROOM_PASSWORD,
    );
    expect(kept).toBe(false);
    expect(guest.url()).not.toContain(ROOM_PASSWORD);
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});

test("a guest who cancels the password question does not come in", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(180_000);
  const server = await hosted(new URL(baseURL!).origin, SERVER_PASSWORD);
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    await useServer(host, server.address, SERVER_PASSWORD);
    await useServer(guest, server.address, SERVER_PASSWORD);
    await clickStop(host, "host", "Online");
    await waitForScene(host, "RoomLobby", 60_000);
    const code = await codeOf(host);
    const [room] = await server.admin().rooms();
    await server.admin().setPassword(room!.id, ROOM_PASSWORD);

    await openJoinLink(guest, code);
    await expect(asking(guest)).toContainText("This room has a password", { timeout: 60_000 });
    await asking(guest).locator('[data-stop="cancel"]').click();
    await expect(asking(guest)).toHaveCount(0);
    await expect(guest.locator("body")).toContainText("That room has a password, and none was entered.", {
      timeout: 30_000,
    });
    expect((await server.admin().rooms())[0]!.people.map((person) => person.name)).not.toContain("Ava");
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});

test("the host names its room and sets its password from the lobby, and a new guest is asked for it", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(240_000);
  const server = await hosted(new URL(baseURL!).origin, SERVER_PASSWORD);
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    await useServer(host, server.address, SERVER_PASSWORD);
    await useServer(guest, server.address, SERVER_PASSWORD);
    await clickStop(host, "host", "Online");
    await waitForScene(host, "RoomLobby", 60_000);
    const code = await codeOf(host);

    // Unnamed: every viewer works the name out from the host's own.
    await expect(host.locator('mc-lobby-header [data-key="room-name"]')).toHaveText("Mara's room", {
      timeout: 30_000,
    });

    await clickStop(host, "room:name", "RoomLobby");
    await expect(asking(host)).toContainText("Name this room", { timeout: 30_000 });
    const nameField = asking(host).locator('[data-stop="field"] input');
    await expect(nameField).toHaveAttribute("type", "text");
    await nameField.fill("Friday night");
    await nameField.press("Enter");
    await expect(host.locator('mc-lobby-header [data-key="room-name"]')).toHaveText("Friday night", {
      timeout: 30_000,
    });
    expect((await server.admin().rooms())[0]!.name).toBe("Friday night");

    await clickStop(host, "room:password", "RoomLobby");
    await expect(asking(host)).toContainText("Room password", { timeout: 30_000 });
    const passwordField = asking(host).locator('[data-stop="field"] input');
    await expect(passwordField).toHaveAttribute("type", "password");
    await passwordField.fill(ROOM_PASSWORD);
    await passwordField.press("Enter");
    await expect(host.locator('mc-lobby-header [data-key="room-lock"]')).toContainText("Password", {
      timeout: 30_000,
    });
    // The host is already in: nothing is asked of it.
    await expect(asking(host)).toHaveCount(0);

    await openJoinLink(guest, code);
    await expect(asking(guest)).toContainText("This room has a password", { timeout: 60_000 });
    await asking(guest).locator('[data-stop="field"] input').fill(ROOM_PASSWORD);
    await asking(guest).locator('[data-stop="field"] input').press("Enter");
    await waitForScene(guest, "RoomLobby", 60_000);
    await expect(guest.locator('mc-lobby-header [data-key="room-name"]')).toHaveText("Friday night");

    // Taking the password away lets the next guest straight in.
    await clickStop(host, "room:password-remove", "RoomLobby");
    await expect(host.locator('mc-lobby-header [data-key="room-lock"]')).toHaveCount(0, { timeout: 30_000 });
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});
