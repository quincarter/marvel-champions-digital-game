import { expect, test, type Page } from "@playwright/test";
import { installPageHelpers, settle } from "./helpers.js";
import { trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * The game's own menu on a chat line (#1354): a right-click opens it beside the pointer with Copy, and Copy puts the
 * message on the clipboard; on a phone a long press opens it as a bottom sheet with Cancel. Run against the dev preview
 * (`?screen=room-chat`), whose `__mcChatArrives(text)` delivers a line from another player.
 */

const MESSAGE = "Ready when you are. Who's taking Rhino?";

async function openChatWithLine(page: Page): Promise<void> {
  await installPageHelpers(page);
  await page.goto("/?screen=room-chat");
  await waitForScene(page, "RoomChatOverlay", 30000);
  await page.evaluate(
    (text) => (window as unknown as { __mcChatArrives: (t: string) => void }).__mcChatArrives(text),
    MESSAGE,
  );
  await settle(page, { quietMs: 400, maxMs: 2000 });
}

test("a right-click on a chat line opens the game's menu, and Copy copies the message", async ({ page, context }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 600, "the anchored menu is the mouse layout on a wide window");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openChatWithLine(page);

  const line = page.locator("mc-chat-lines .line", { hasText: MESSAGE });
  await line.click({ button: "right" });
  const copy = page.getByRole("menuitem", { name: "Copy" });
  await expect(copy).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Cancel" })).toHaveCount(0);

  await copy.click();
  await expect(copy).toHaveCount(0);
  await expect(page.getByText("Copied", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(MESSAGE);
  expect(errors).toEqual([]);
});

test("a long press on a chat line opens the menu as a bottom sheet on a phone", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 600, "the sheet is the touch layout");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  // Headless touch Chromium may not let the page read the clipboard back: record what is written instead.
  await page.addInitScript(() => {
    const written: string[] = [];
    (window as unknown as { __copied: string[] }).__copied = written;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text: string) => (written.push(text), Promise.resolve()) },
    });
  });
  await openChatWithLine(page);

  const box = (await page.locator("mc-chat-lines .line", { hasText: MESSAGE }).boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.waitForTimeout(800);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

  await expect(page.getByRole("menuitem", { name: "Copy" })).toBeVisible();
  const cancel = page.getByRole("menuitem", { name: "Cancel" });
  await expect(cancel).toBeVisible();
  // The sheet spans the bottom of the screen.
  const sheet = (await page.locator("mc-context-menu .menu").boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(sheet.width).toBeGreaterThan(viewport.width * 0.9);
  expect(sheet.y + sheet.height).toBeGreaterThan(viewport.height - 40);

  await cancel.tap();
  await expect(cancel).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)).toEqual([]);

  // Press and hold again, and this time tap Copy: the message goes to the clipboard and "Copied" shows.
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.waitForTimeout(800);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const copy = page.getByRole("menuitem", { name: "Copy" });
  await expect(copy).toBeVisible();
  await copy.tap();
  await expect(copy).toHaveCount(0);
  await expect(page.getByText("Copied", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)).toEqual([MESSAGE]);
  expect(errors).toEqual([]);
});
