import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, waitFor } from "./helpers.js";
import { openJoinLink } from "./live-room-helpers.js";
import { hosted, player, useServer } from "./room-server-helpers.js";
import { clickStop, routeStops, waitForScene } from "./wave6-helpers-a.js";

/**
 * The host removes a guest from the lobby (#1598): Remove on the guest's card asks first, with Cancel, Remove and Remove
 * and keep out. A removed guest is told and can join again; a kept-out one is refused, even under another name, until the
 * host lets the removed players back in from Settings. The server is the real self-hosted one (`packages/room-server`).
 */

const PASSWORD = "friday night";

const notice = (page: Page) => page.locator('[data-scene="OptionNoticeOverlay"]');
const confirmOn = (page: Page) => page.locator('[data-scene="EndTurnConfirmOverlay"]');
/** A person's card (or line) in the lobby's People list. */
const person = (page: Page, name: string) => page.locator('[data-scene="RoomLobby"] [data-person]', { hasText: name });

const codeOf = (host: Page): Promise<string> =>
  waitFor(() => host.evaluate(() => new URLSearchParams(location.search).get("room")), "the room's code", 60_000);

/** The guest's remembered rooms (the Rejoin list's storage), as text. */
const rooms = (guest: Page): Promise<string> => guest.evaluate(() => localStorage.getItem("mc-recent-rooms") ?? "");

/** A guest opens the host's join link and reaches the lobby. */
async function join(guest: Page, code: string): Promise<void> {
  await guest.goto("about:blank");
  await openJoinLink(guest, code);
  await waitForScene(guest, "RoomLobby", 60_000);
}

/** A kept-out guest opens the join link: the room turns them away with the same notice as a removal. */
async function joinRefused(guest: Page, code: string): Promise<void> {
  await guest.goto("about:blank");
  await openJoinLink(guest, code);
  // Turned away at the door, the reason shows on Play online itself.
  await expect(guest.locator("body")).toContainText("removed you from this room", { timeout: 30_000 });
  await expect.poll(() => activeScenes(guest)).toContain("Online");
  expect(await activeScenes(guest)).not.toContain("RoomLobby");
}

/** Presses the guest's Remove (its stop is keyed by the roster id, so it is read off the lobby's stops). */
async function pressRemove(host: Page): Promise<string> {
  const stop = await waitFor(
    async () =>
      (await routeStops(host, "RoomLobby"))?.stops.find(({ key }) => key.startsWith("remove-person:"))?.key ?? null,
    "the guest's Remove button",
    30_000,
  );
  await clickStop(host, stop, "RoomLobby");
  await expect(confirmOn(host)).toBeVisible({ timeout: 10_000 });
  return stop;
}

test("the host removes a guest, who is told and can join again", async ({ browser, baseURL }, info) => {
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
    await join(guest, code);
    await expect(person(host, "Ava")).toBeVisible({ timeout: 30_000 });

    // Cancel leaves the guest where they are.
    await pressRemove(host);
    await expect(confirmOn(host)).toContainText("Remove Ava?");
    await clickStop(host, "cancel", "EndTurnConfirmOverlay");
    await expect(confirmOn(host)).toHaveCount(0);
    await expect(person(host, "Ava")).toBeVisible();

    // The box offers all three answers; Remove takes the guest out.
    await pressRemove(host);
    await expect(confirmOn(host)).toContainText("Remove Ava?");
    const keys = (await routeStops(host, "EndTurnConfirmOverlay"))?.stops.map(({ key }) => key);
    expect(keys).toEqual(expect.arrayContaining(["cancel", "alt", "ok"]));
    await expect(confirmOn(host)).toContainText("Remove and keep out");
    // The guest remembered the room, so a Rejoin row would show if the removal did not forget it.
    await expect.poll(() => rooms(guest), { timeout: 30_000 }).toContain(code);
    await clickStop(host, "ok", "EndTurnConfirmOverlay");
    await expect(person(host, "Ava")).toHaveCount(0, { timeout: 30_000 });

    // The guest is told, and is on Play online.
    await expect(notice(guest)).toContainText("The host or whoever runs the server removed you from this room.", {
      timeout: 30_000,
    });
    await expect.poll(() => activeScenes(guest), { timeout: 30_000 }).toContain("Online");
    // The room is forgotten, so Play online has no Rejoin row for it.
    await expect(guest.locator('[data-scene="Online"]').getByText("Rejoin", { exact: true })).toHaveCount(0);
    await expect.poll(() => rooms(guest), { timeout: 30_000 }).not.toContain(code);

    // A plain Remove keeps nobody out: the same guest joins again.
    await join(guest, code);
    await expect(person(host, "Ava")).toBeVisible({ timeout: 30_000 });
    expect(await activeScenes(host)).toContain("RoomLobby");
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});

test("Remove and keep out refuses the guest, even under a new name, until the host lets them back in", async ({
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
    await join(guest, code);
    await expect(person(host, "Ava")).toBeVisible({ timeout: 30_000 });
    // Nobody is kept out yet, so Settings has no way to let anyone back in.
    expect(await routeStops(host, "RoomLobby").then((r) => r?.stops.some(({ key }) => key === "unblock"))).toBe(false);

    await pressRemove(host);
    await clickStop(host, "alt", "EndTurnConfirmOverlay");
    await expect(person(host, "Ava")).toHaveCount(0, { timeout: 30_000 });
    await expect(notice(guest)).toContainText("The host or whoever runs the server removed you from this room.", {
      timeout: 30_000,
    });

    // The guest comes back with the same name, then with another (set after the player's own, so it wins): refused both times.
    await joinRefused(guest, code);
    await guest.addInitScript(() => {
      const stored = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
      localStorage.setItem("mc-settings", JSON.stringify({ ...stored, onlineName: "Zed" }));
      // The setting's own row is what counts (`save-data/synced-settings.ts`), and the first join wrote it.
      localStorage.setItem("mc-setting:onlineName", JSON.stringify("Zed"));
    });
    await joinRefused(guest, code);
    await expect(person(host, "Zed")).toHaveCount(0);

    // Settings counts the people kept out; Let them in opens the room to them again.
    const unblock = host.locator('[data-scene="RoomLobby"] [data-key="unblock"]').first();
    await expect(unblock).toContainText("Let the removed player back in (1)", { timeout: 30_000 });
    await clickStop(host, "unblock", "RoomLobby");
    await expect(confirmOn(host)).toContainText("Let removed players back in?");
    await clickStop(host, "ok", "EndTurnConfirmOverlay");
    await expect(confirmOn(host)).toHaveCount(0);
    await waitFor(
      async () => ((await routeStops(host, "RoomLobby"))?.stops.some(({ key }) => key === "unblock") ? null : true),
      "the button gone once nobody is kept out",
      30_000,
    );

    await join(guest, code);
    await expect(person(host, "Zed")).toBeVisible({ timeout: 30_000 });
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});

/** Both players in a started game of one room, past their mulligans. */
async function startedGame(host: Page, guest: Page, server: { address: string }): Promise<string> {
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
  return code;
}

test("the host removes a guest from Pause during a game, and the guest has no Rejoin row", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const server = await hosted(new URL(baseURL!).origin, PASSWORD);
  const host = await player(browser, baseURL!, "Mara");
  const guest = await player(browser, baseURL!, "Ava");
  try {
    const code = await startedGame(host, guest, server);

    // Pause > Room lists the other people; the guest's row asks first.
    await host.keyboard.press("Escape");
    await waitForScene(host, "PauseOverlay", 10_000);
    await host.getByRole("button", { name: "Room", exact: true }).first().click();
    const stop = await waitFor(
      async () =>
        (await routeStops(host, "PauseOverlay"))?.stops.find(({ key }) => key.startsWith("remove-person:"))?.key ??
        null,
      "the guest's Remove row in Pause",
      30_000,
    );
    await clickStop(host, stop, "PauseOverlay");
    await expect(confirmOn(host)).toContainText("Remove Ava?", { timeout: 10_000 });
    const keys = (await routeStops(host, "EndTurnConfirmOverlay"))?.stops.map(({ key }) => key);
    expect(keys).toEqual(expect.arrayContaining(["cancel", "alt", "ok"]));
    // The guest remembered the room, so a Rejoin row would show if the removal did not forget it.
    await expect.poll(() => rooms(guest), { timeout: 30_000 }).toContain(code);
    await clickStop(host, "ok", "EndTurnConfirmOverlay");

    // The guest is told, lands on Play online, and has no Rejoin row for the room.
    await expect(notice(guest)).toContainText("removed you from this room", { timeout: 30_000 });
    await expect.poll(() => activeScenes(guest), { timeout: 30_000 }).toContain("Online");
    await expect(guest.locator('[data-scene="Online"]')).not.toContainText("Rejoin");
    await expect(guest.locator('[data-scene="Online"]')).not.toContainText(code);
    await expect.poll(() => rooms(guest), { timeout: 30_000 }).not.toContain(code);
  } finally {
    await guest.context().close();
    await host.context().close();
    await server.stop();
  }
});
