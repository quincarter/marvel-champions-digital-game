import { expect, type BrowserContext, type Page } from "@playwright/test";
import { SYNC } from "./sync-ui-helpers.js";

/** Signing in on the Account page as the installed app does (a typed code, so no Clerk), and picking a save file. */
export const PAGE = "mc-account-page";
const CODE = "ABCD2345";
export const ACCOUNT = "a".repeat(32);
const DEVICE = "b".repeat(16);
export const SPACE = "c".repeat(32);
export const TOKEN = `mca.${ACCOUNT}.${DEVICE}.${"s".repeat(43)}`;
export const DATA_KEY = Buffer.alloc(32, 7).toString("base64");

export const ANDROID_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36";

export const stop = (page: Page, key: string) => page.locator(`${PAGE} [data-stop="${key}"]`);

/** The app's shell and the `/auth` routes an app sign-in uses, added once the device has its saves. */
export async function installApp(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const shell = window as unknown as { Capacitor: object; androidBridge: object };
    // `@capacitor/core` replaces the global once a chunk loads it, and tells an Android app by this bridge.
    shell.androidBridge = { postMessage: () => {} };
    shell.Capacitor = { isNativePlatform: () => true, PluginHeaders: [] };
  });
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "*",
  };
  const devices = [{ id: DEVICE, name: "App on Android", platform: "android", createdAt: 1, lastSeen: Date.now() }];
  await context.route(`${SYNC}/auth/**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.method() === "POST" && request.url().endsWith("/auth/session")) {
      const json = {
        sessionToken: TOKEN,
        accountId: ACCOUNT,
        spaceId: SPACE,
        dataKey: DATA_KEY,
        devices,
        currentDeviceId: DEVICE,
      };
      return route.fulfill({ status: 201, headers, json });
    }
    return route.fulfill({ status: 200, headers, json: { devices, currentDeviceId: DEVICE } });
  });
  await context.route("https://marvel.champions-digital-game.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>The website</title>" }),
  );
}

export async function signIn(page: Page, context: BrowserContext): Promise<void> {
  await enterSignInCode(page, context);
  await expect(stop(page, "data-export")).toBeVisible({ timeout: 30_000 });
}

/** The sign-in up to its code, for a sign-in that stops at a question. */
export async function enterSignInCode(page: Page, context: BrowserContext): Promise<void> {
  const opened = context.waitForEvent("page");
  await stop(page, "app-browser").click();
  await (await opened).close();
  await stop(page, "app-code-field").click();
  await page.keyboard.type(CODE);
  await page.keyboard.press("Enter");
}

export async function pickFile(page: Page, text: string): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await stop(page, "data-import").click();
  await (await chooser).setFiles({ name: "save.json", mimeType: "application/json", buffer: Buffer.from(text) });
}
