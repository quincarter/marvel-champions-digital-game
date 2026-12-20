import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, waitFor } from "./helpers.js";
import { openJoinLink } from "./live-room-helpers.js";
import { hosted, player, useServer } from "./room-server-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/**
 * What an admin of a self-hosted server does in a room, as its players see it (#1454). The server is the real one
 * (`packages/room-server`), and the spec acts through what its admin panel calls: someone is taken out of a lobby, then
 * blocked; a room is closed in the middle of a game.
 */

const PASSWORD = "friday night";

const notice = (page: Page) => page.locator('[data-scene="OptionNoticeOverlay"]');

const codeOf = (host: Page): Promise<string> =>
  waitFor(() => host.evaluate(() => new URLSearchParams(location.search).get("room")), "the room's code", 60_000);

const idOf = async (server: Awaited<ReturnType<typeof hosted>>, name: string) => {
  const [room] = await server.admin().rooms();
  return { room: room!.id, person: room!.people.find((each) => each.name === name)!.id };
};

test("a player is told when they are removed, can come back, and is told when they are blocked", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(180_000);
  const server = await hosted(new URL(baseURL!).origin, PASSWORD);
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    await useServer(host, server.address, PASSWORD);
    await useServer(guest, server.address, PASSWORD);
    await clickStop(host, "host", "Online");
    await waitForScene(host, "RoomLobby", 60_000);
    const code = await codeOf(host);
    const join = async () => {
      await guest.goto("about:blank");
      await openJoinLink(guest, code);
    };
    await join();
    await waitForScene(guest, "RoomLobby", 60_000);
    await clickStop(guest, "chat-pill", "RoomLobby");
    await expect(guest.locator("mc-lobby-chat .notice")).toHaveText("Whoever runs this server can read this chat.");

    const first = await idOf(server, "Ava");
    expect(await server.admin().removePerson(first.room, first.person, null)).toEqual({ name: "Ava", closed: false });
    await expect(notice(guest)).toContainText("The host or whoever runs the server removed you from this room.", {
      timeout: 30_000,
    });
    await expect(notice(guest)).toContainText("You're out of the room");
    expect(await activeScenes(host)).toContain("RoomLobby");

    await join();
    await waitForScene(guest, "RoomLobby", 60_000);
    const second = await idOf(server, "Ava");
    await server.admin().removePerson(second.room, second.person, { scope: "server", by: "quin" });
    await expect(notice(guest)).toContainText("removed you from this room", { timeout: 30_000 });
    await join();
    await expect(guest.locator("body")).toContainText("Whoever runs the server has blocked you from it.", {
      timeout: 30_000,
    });
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});

test("a room closed in the middle of a game says who closed it, and the guest goes on alone", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(240_000);
  const server = await hosted(new URL(baseURL!).origin, PASSWORD);
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    await useServer(host, server.address, PASSWORD);
    await useServer(guest, server.address, PASSWORD);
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

    const [room] = await server.admin().rooms();
    expect(await server.admin().closeRoom(room!.id)).toBe(true);
    for (const page of [host, guest])
      await expect(notice(page)).toContainText("Whoever runs the server closed the room.", { timeout: 30_000 });
    await notice(guest).getByText("Continue in single player").click();
    await waitForScene(guest, "Board", 60_000);
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});
