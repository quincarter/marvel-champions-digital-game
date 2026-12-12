import { expect, test, type Page } from "@playwright/test";
import { ROOM_PROTOCOL_VERSION } from "@mc/sync-worker/room-protocol";
import { clickText, isSceneUp, settle, trackPageErrors, waitFor } from "./helpers.js";
import { routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The room server, from Settings > More (#1395) and from Play online (#1456): a player points online rooms at a server they or a friend run. The dialog
 * checks the address's `/health` before it saves, refuses an address that isn't a room server, and one tap on Official
 * saves and goes back. The server here is a routed stand-in; the real one is `packages/room-server`.
 */

const SETTINGS = "SettingsOverlay";
const SERVER = "https://rooms.example.test";

const health = (page: Page) =>
  page.route(`${SERVER}/health`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        ok: true,
        server: "mc-room-server",
        name: "Friday table",
        version: "dev",
        protocol: ROOM_PROTOCOL_VERSION,
      }),
    }),
  );

const onlinePage = (page: Page) => page.locator('[data-scene="Online"] mc-online-page');

const dialog = (page: Page) => page.locator('#mc-ui [data-scene="RoomServerOverlay"] mc-room-server-dialog');

async function storedServer(page: Page): Promise<string | undefined> {
  return page.evaluate(() => {
    const raw = localStorage.getItem("mc-settings");
    return raw ? (JSON.parse(raw) as { roomServer?: string }).roomServer : undefined;
  });
}

async function openRow(page: Page): Promise<void> {
  await clickText(page, "SETTINGS", { sceneKey: "Title", until: () => isSceneUp(page, SETTINGS) });
  await settle(page);
  const stop = async (key: string) =>
    waitFor(
      async () => (await routeStops(page, SETTINGS))?.stops.find((s) => s.key === key)?.rect ?? null,
      `Settings draws ${key}`,
      10000,
    );
  const more = await stop("tab:more");
  await page.mouse.click(more.x + more.width / 2, more.y + more.height / 2);
  await settle(page);
  const row = await stop("row:room-server:change");
  await page.mouse.click(row.x + row.width / 2, row.y + row.height / 2);
  await expect(dialog(page)).toBeVisible();
}

test("a custom room server is checked before it saves, a page that isn't one is refused, and Official goes back", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "the dialog's own layout is checked by its screenshots");
  const errors = trackPageErrors(page);
  let healthy = false;
  await page.route(`${SERVER}/health`, (route) =>
    healthy
      ? route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify({
            ok: true,
            server: "mc-room-server",
            name: "Friday table",
            version: "dev",
            protocol: ROOM_PROTOCOL_VERSION,
          }),
        })
      : route.fulfill({ status: 200, contentType: "text/html", body: "<html>a blog</html>" }),
  );
  await openApp(page, "unlock=all");
  await waitForScene(page, "Title", 30000);
  await settle(page);
  await openRow(page);

  const prompt = dialog(page);
  await prompt.locator('[data-stop="custom"]').click();
  const field = prompt.locator('[data-stop="field"] input');
  await field.fill("rooms.example.test/");
  await prompt.locator('[data-stop="check"]').click();
  await expect(prompt.locator('.note[data-tone="error"]')).toBeVisible();
  // The button inside the mc-button host carries the disabled state.
  await expect(prompt.locator('[data-stop="save"] button')).toBeDisabled();

  healthy = true;
  await prompt.locator('[data-stop="check"]').click();
  await expect(prompt).toContainText("Friday table");
  await prompt.locator('[data-stop="save"]').click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await storedServer(page), "the address is saved without its trailing slash").toBe(SERVER);

  await openRow(page);
  await dialog(page).locator('[data-stop="official"]').click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await storedServer(page), "Official clears it").toBe("");
  expect(errors).toEqual([]);
});

test("Play online names the room server and changes it there", async ({ page }) => {
  const errors = trackPageErrors(page);
  await health(page);
  await openApp(page, "screen=online", { landing: "Online" });
  const online = onlinePage(page);
  await expect(online).toContainText("Room server: Official");
  await online.locator('[data-stop="server"]').click();
  const prompt = dialog(page);
  await prompt.locator('[data-stop="custom"]').click();
  await prompt.locator('[data-stop="field"] input').fill("rooms.example.test");
  await prompt.locator('[data-stop="check"]').click();
  await expect(prompt).toContainText("Friday table");
  await prompt.locator('[data-stop="save"]').click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(online).toContainText("Room server: rooms.example.test");
  expect(await storedServer(page)).toBe(SERVER);
  expect(errors).toEqual([]);
});

test("a pasted join link that names a server asks first, and Cancel changes nothing", async ({ page }) => {
  const errors = trackPageErrors(page);
  await health(page);
  await openApp(page, "screen=online", { landing: "Online" });
  const online = onlinePage(page);
  await online
    .locator('[data-stop="code"] input')
    .fill("https://marvel.champions-digital-game.com/#join=ABC234&server=rooms.example.test");
  await online.locator('[data-stop="join"]').click();
  const prompt = dialog(page);
  // The address is shown and checked at once; the Official / Custom choice is not (the link made it).
  await expect(prompt.locator('[data-stop="field"] input')).toHaveValue(SERVER);
  await expect(prompt).toContainText("Friday table");
  await expect(prompt.locator('[data-stop="official"]')).toHaveCount(0);
  await prompt.locator('[data-stop="cancel"]').click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(online).toContainText("Room server: Official");
  expect((await storedServer(page)) ?? "").toBe("");
  expect(errors).toEqual([]);
});

test("on a self-hosted server, Live now can list the official server's rooms too", async ({ page }) => {
  const errors = trackPageErrors(page);
  const room = (code: string, host: string, updatedAt: number) => ({
    code,
    host,
    mode: "strict",
    seatsTaken: 1,
    seatsTotal: 2,
    started: false,
    updatedAt,
  });
  // Each server's list over its socket: the stand-in answers any server, by its address.
  await page.routeWebSocket(/\/rooms\/live\/ws$/, (ws) => {
    const mine = ws.url().includes("rooms.example.test");
    ws.onMessage((message) => {
      if (message === "ping") ws.send("pong");
    });
    ws.send(
      JSON.stringify({
        type: "rooms",
        rooms: mine ? [room("MINE22", "Theo", 20)] : [room("OFF333", "Mara", 30), room("OFF222", "Priya", 10)],
      }),
    );
  });
  await page.addInitScript((address) => {
    const stored = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as Record<string, unknown>;
    localStorage.setItem("mc-settings", JSON.stringify({ ...stored, roomServer: address }));
  }, SERVER);
  await openApp(page, "screen=online", { landing: "Online" });
  const online = onlinePage(page);
  const details = () => online.locator("mc-list-row .detail").allInnerTexts();
  const badges = () => online.locator("mc-list-row mc-stamp .word").allTextContents();
  await expect.poll(details).toEqual(["Theo · 1/2 seats · Looking for 1 more"]);
  await online.locator('[data-stop="live-both"]').click();
  await expect
    .poll(details)
    .toEqual([
      "Mara · 1/2 seats · Looking for 1 more",
      "Theo · 1/2 seats · Looking for 1 more",
      "Priya · 1/2 seats · Looking for 1 more",
    ]);
  expect(await badges()).toEqual(["Official", "Self-hosted", "Official"]);
  expect(await storedServer(page), "the server in use stays").toBe(SERVER);
  await online.locator('[data-stop="live-both"]').click();
  await expect.poll(details).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("a server with a password asks for it once, and then lists its rooms", async ({ page }) => {
  const errors = trackPageErrors(page);
  const token = "T".repeat(43);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  const answer = (status: number, body: unknown) => ({
    status,
    contentType: "application/json",
    headers: cors,
    body: JSON.stringify(body),
  });
  const health = { ok: true, server: "mc-room-server", name: "Friday table", version: "dev", password: true };
  await page.route(`${SERVER}/health`, (route) =>
    route.fulfill(answer(200, { ...health, protocol: ROOM_PROTOCOL_VERSION })),
  );
  await page.route(`${SERVER}/access`, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const right = (route.request().postDataJSON() as { password?: string }).password === "friday night";
    return route.fulfill(right ? answer(200, { token }) : answer(401, { reason: "password" }));
  });
  const rows = [
    { code: "MINE22", host: "Theo", mode: "strict", seatsTaken: 1, seatsTotal: 2, started: false, updatedAt: 1 },
  ];
  await page.route(`${SERVER}/rooms/live`, (route) =>
    route.request().headers()["authorization"] === `Bearer ${token}`
      ? route.fulfill(answer(200, { rooms: rows }))
      : route.request().method() === "OPTIONS"
        ? route.fulfill({ status: 204, headers: cors })
        : route.fulfill(answer(401, { reason: "password" })),
  );
  // The list's socket is refused, so the list comes from the call above.
  await page.routeWebSocket(/\/rooms\/live\/ws$/, (ws) => ws.close({ code: 4401, reason: "password" }));
  await openApp(page, "screen=online", { landing: "Online" });
  const online = onlinePage(page);
  await online.locator('[data-stop="server"]').click();
  const prompt = dialog(page);
  await prompt.locator('[data-stop="custom"]').click();
  await prompt.locator('[data-stop="field"] input').fill("rooms.example.test");
  await prompt.locator('[data-stop="check"]').click();
  const password = prompt.locator('[data-stop="password"] input');
  await expect(password).toHaveAttribute("type", "password");
  await expect(prompt.locator('[data-stop="save"] button')).toBeDisabled();

  await password.fill("a guess");
  await prompt.locator('[data-stop="save"]').click();
  await expect(prompt).toContainText("That is not the password");
  expect((await storedServer(page)) ?? "", "nothing is saved without it").toBe("");

  await password.fill("friday night");
  await password.press("Enter");
  await expect(dialog(page)).toHaveCount(0);
  expect(await storedServer(page)).toBe(SERVER);
  await expect(online.locator("mc-list-row .detail").first()).toContainText("Theo");

  await online.locator('[data-stop="server"]').click();
  await expect(dialog(page)).toContainText("Friday table");
  await expect(dialog(page).locator('[data-stop="password"]'), "asked only once").toHaveCount(0);
  expect(errors).toEqual([]);
});
