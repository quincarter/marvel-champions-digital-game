import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, installPageHelpers, waitForText } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide } from "./wave6-helpers-b.js";
import { twoHeroReplay } from "./replay-file-helpers.js";

/**
 * A replay file opened from outside the installed game (`platform/opened-file.ts`), with the desktop app's shell
 * stubbed: the file waits in the shell, and the game opens it whether it started with it or was already running.
 */

/** The stubbed shell's file, kept over a reload as the real shell keeps it (`src-tauri/src/opened_file.rs`). */
const FILE = "stub-opened-file";

/** Makes the page look like the desktop app, whose shell hands over the file `offer` leaves with it. */
async function installShell(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    const callbacks = new Map<number, (event: unknown) => void>();
    const shell = window as unknown as Record<string, unknown>;
    const waiting = (): { token: string; base64: string } | null => JSON.parse(sessionStorage.getItem(key) ?? "null");
    shell.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    shell.__TAURI_INTERNALS__ = {
      convertFileSrc: (path: string) => path,
      metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
      transformCallback: (callback: (event: unknown) => void) => {
        callbacks.set(callbacks.size + 1, callback);
        return callbacks.size;
      },
      invoke: async (command: string, args: Record<string, unknown> = {}) => {
        if (command === "plugin:event|listen" && args.event === "opened-file") {
          shell.__announceFile = () =>
            callbacks.get(args.handler as number)?.({ event: "opened-file", id: 1, payload: waiting()?.token });
        }
        if (command === "opened_file_pending") return waiting()?.token ?? null;
        if (command === "opened_file_take") {
          const file = waiting();
          if (file?.token !== args.token) throw new Error("That file is no longer waiting");
          sessionStorage.removeItem(key);
          return Uint8Array.from(atob(file!.base64), (char) => char.charCodeAt(0)).buffer;
        }
        return null;
      },
    };
  }, FILE);
}

/** Leaves a file with the shell. */
const offer = (page: Page, contents: Buffer): Promise<void> =>
  page.evaluate(
    ([key, base64]) => sessionStorage.setItem(key!, JSON.stringify({ token: "7", base64 })),
    [FILE, contents.toString("base64")],
  );

test("a replay file the game is started with goes to the versus screen, then the board", async ({ page }) => {
  const replay = await twoHeroReplay(page);
  await offer(page, replay);
  await installShell(page);
  await page.goto("/?again=1");
  await waitForScene(page, "ReplayVersus", 30000);
  expect(await activeScenes(page)).not.toContain("Title");
  await page.keyboard.press("Space");
  await waitForScene(page, "Board", 30000);
  await waitForScene(page, "ReplayTransportOverlay", 30000);
});

test("a replay file opened while the game runs opens there too, once", async ({ page }) => {
  const replay = await twoHeroReplay(page);
  await installShell(page);
  await page.goto("/?again=1");
  await waitForScene(page, "Title", 30000);
  await offer(page, replay);
  // The page starts again to open it.
  await Promise.all([
    page.waitForEvent("load"),
    page.evaluate(() => (window as unknown as { __announceFile: () => void }).__announceFile()),
  ]);
  await waitForScene(page, "ReplayVersus", 30000);
  // Its token is off the address and the file is spent: starting the page again goes to the title menu.
  await page.reload();
  await waitForScene(page, "Title", 30000);
});

test("a file that isn't a replay says so, and Main menu goes to the title menu", async ({ page }) => {
  await installPageHelpers(page);
  await quietGuide(page);
  await openApp(page);
  await offer(page, Buffer.from("a shopping list"));
  await installShell(page);
  await page.goto("/?again=1");
  await waitForText(page, "isn't a replay", { timeoutMs: 30000 });
  expect(await activeScenes(page)).not.toContain("Title");
  await clickText(page, "MAIN MENU");
  await waitForScene(page, "Title");
});

test("a replay file opened while watching a live game takes over from it", async ({ page }) => {
  await openApp(page);
  await offer(page, Buffer.from("a shopping list"));
  await installShell(page);
  // Watching keeps the live game on the address, for a reload to go back to.
  await page.goto("/?watching=xqfaQSjheyfI");
  await waitForText(page, "isn't a replay", { timeoutMs: 30000 });
  expect(page.url()).not.toContain("watching");
});
