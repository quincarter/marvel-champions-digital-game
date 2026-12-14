import { expect, test, type Page } from "@playwright/test";
import { gradientPng } from "./room-branding-pictures.js";
import { dropDevJump, hosted, player, useServer } from "./room-server-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/**
 * A self-hosted server's own logo, name and background in its rooms' lobby (#1454). The server is the real one
 * (`packages/room-server`), given two drawn pictures where its admin panel's pictures page would put them. The lobby
 * shows them, the player hides them and they stay hidden after a reload.
 */

const PASSWORD = "friday night";
const NAME = "Harbour Games";

async function brandedServer(origin: string) {
  const server = await hosted(origin, PASSWORD, { name: NAME });
  expect(server.branding().set("logo", gradientPng(128, 128, [200, 60, 40], [240, 200, 60]))).toBeNull();
  expect(server.branding().set("background", gradientPng(640, 360, [20, 40, 90], [120, 170, 220]))).toBeNull();
  return server;
}

const brand = (page: Page) => page.locator("mc-lobby-brand");
const lobby = (page: Page) => page.locator("mc-room-lobby-page");
const focusOf = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __mcFocusState: Record<string, () => { focus: string | null }> }).__mcFocusState[
        "RoomLobby"
      ]!().focus,
  );

async function openLobby(host: Page, address: string): Promise<void> {
  await useServer(host, address, PASSWORD);
  await clickStop(host, "host", "Online");
  await waitForScene(host, "RoomLobby", 60_000);
}

test("the lobby shows the server's logo, name and background, and Hide branding takes them away for good", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "one desktop context");
  test.setTimeout(180_000);
  const server = await brandedServer(new URL(baseURL!).origin);
  const host = await player(browser, baseURL!, "Mara");
  try {
    await openLobby(host, server.address);

    await expect(brand(host).locator(".name")).toHaveText(NAME, { timeout: 30_000 });
    await expect(brand(host).locator("img[data-ready]")).toBeVisible();
    await expect(lobby(host)).toHaveAttribute("branded", "");
    await expect(brand(host).locator("mc-lobby-button")).toContainText("Hide branding");

    await clickStop(host, "branding", "RoomLobby");
    await expect(brand(host).locator(".name")).toHaveCount(0);
    await expect(brand(host).locator("img")).toHaveCount(0);
    await expect(lobby(host)).not.toHaveAttribute("branded", "");
    await expect(brand(host).locator("mc-lobby-button")).toContainText("Show server branding");
    expect(await host.evaluate(() => JSON.parse(localStorage.getItem("mc-settings") ?? "{}").serverBranding)).toBe(
      false,
    );

    // Hidden stays hidden: the room comes back after a reload, and nothing is read from the server for it.
    await dropDevJump(host);
    await host.reload();
    await waitForScene(host, "RoomLobby", 90_000);
    await expect(brand(host).locator("mc-lobby-button")).toContainText("Show server branding", {
      timeout: 30_000,
    });
    await expect(brand(host).locator(".name")).toHaveCount(0);
    await expect(lobby(host)).not.toHaveAttribute("branded", "");

    // Turned back on in the lobby, it is read then.
    await clickStop(host, "branding", "RoomLobby");
    await expect(brand(host).locator(".name")).toHaveText(NAME, { timeout: 30_000 });
    await expect(lobby(host)).toHaveAttribute("branded", "");

    // By keyboard on a phone's width: the button moves to the Settings tab, so the focus goes to the one beside it.
    await host.setViewportSize({ width: 412, height: 924 });
    await expect(lobby(host)).toHaveAttribute("mode", "tabs");
    await host.keyboard.press("Tab");
    for (let i = 0; i < 40 && (await focusOf(host)) !== "branding"; i++) await host.keyboard.press("Tab");
    expect(await focusOf(host)).toBe("branding");
    await host.keyboard.press("Enter");
    await expect(brand(host).locator(".name")).toHaveCount(0);
    await expect.poll(() => focusOf(host)).toBe("copy");
  } finally {
    await host.context().close();
    await server.stop();
  }
});
