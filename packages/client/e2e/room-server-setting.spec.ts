import { expect, test, type Page } from "@playwright/test";
import { ROOM_PROTOCOL_VERSION } from "@mc/sync-worker/room-protocol";
import { clickText, isSceneUp, settle, trackPageErrors, waitFor } from "./helpers.js";
import { routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Settings > More > Room server (#1395): a player points online rooms at a server they or a friend run. The dialog
 * checks the address's `/health` before it saves, refuses an address that isn't a room server, and one tap on Official
 * saves and goes back. The server here is a routed stand-in; the real one is `packages/room-server`.
 */

const SETTINGS = "SettingsOverlay";
const SERVER = "https://rooms.example.test";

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
