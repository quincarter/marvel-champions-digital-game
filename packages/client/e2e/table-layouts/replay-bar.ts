import { expect, test } from "@playwright/test";
import { settle, trackPageErrors, waitFor, zoneRect } from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";
import { centre } from "./shared.js";

/**
 * Watching a replay on a phone (#659): its controls run along the foot of the screen, over no card, and a tap steps the
 * game. Each layout's own spec calls this with its id.
 */

const BESIDE = ["back", "play", "forward", "inspect", "speed", "share", "exportLog", "export", "exit", "seek"];
/** Upright, the bar is a timeline over one row of buttons, and the rest is in the menu. */
const UPRIGHT = ["start", "back", "play", "forward", "end", "speed", "exit", "seek"];

export function replayBarSpec(layout: string): void {
  for (const size of [
    { width: 375, height: 667 },
    { width: 667, height: 375 },
  ]) {
    test(`at ${size.width}x${size.height} a replay's controls are all in reach, and step the game`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(size);
      const errors = trackPageErrors(page);
      await keepLayoutIn(page, layout);
      await openApp(page, "screen=replay&commands=12", { landing: "Board" });
      await waitFor(() => zoneRect(page, "villain"), "the table of this layout", 30_000);
      const rectOf = (id: string) =>
        page.evaluate(
          (key) =>
            (window as unknown as { __mcReplayDebug?: { rect(id: string): Rect | null } }).__mcReplayDebug?.rect(key) ??
            null,
          id,
        );
      await waitFor(() => rectOf("exit"), "the replay's controls");
      await settle(page);
      const hand = (await zoneRect(page, "hand"))!;
      for (const key of size.width < size.height ? UPRIGHT : BESIDE) {
        const rect = (await rectOf(key))!;
        expect(rect.x, key).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width, key).toBeLessThanOrEqual(size.width);
        expect(rect.y + rect.height, key).toBeLessThanOrEqual(size.height);
        const clear = rect.y >= hand.y + hand.height || rect.y + rect.height <= hand.y;
        expect(clear, `${key} over the hand`).toBe(true);
      }
      const before = await gameFacts<number>(page, "(s) => s.version");
      const at = centre((await rectOf("forward"))!);
      await page.touchscreen.tap(at.x, at.y);
      await expect.poll(() => gameFacts<number>(page, "(s) => s.version")).not.toBe(before);
      expect(errors).toEqual([]);
    });
  }

  test("upright, a drag along the timeline moves the game, a swipe lifted over a button presses nothing, and the menu holds the rest", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 375, height: 667 });
    const errors = trackPageErrors(page);
    await keepLayoutIn(page, layout);
    await openApp(page, "screen=replay&commands=12", { landing: "Board" });
    await waitFor(() => zoneRect(page, "villain"), "the table of this layout", 30_000);
    type Hook = { rect(id: string): Rect | null; state(): { position: number; inspecting: boolean } };
    const rectOf = (id: string) =>
      page.evaluate((key) => (window as unknown as { __mcReplayDebug?: Hook }).__mcReplayDebug?.rect(key) ?? null, id);
    const replay = () => page.evaluate(() => (window as unknown as { __mcReplayDebug: Hook }).__mcReplayDebug.state());
    await waitFor(() => rectOf("exit"), "the replay's controls");
    await settle(page);

    const cdp = await page.context().newCDPSession(page);
    const swipe = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
      for (let i = 1; i <= 8; i++) {
        const point = { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 };
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
        await page.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };

    const seek = (await rectOf("seek"))!;
    const middle = seek.y + seek.height / 2;
    // Lifted over a button, the drag still only moves the game: Exit would have left the replay.
    await swipe({ x: seek.x + 10, y: middle }, centre((await rectOf("exit"))!));
    await expect.poll(async () => (await replay()).position).toBe(12);
    await swipe(centre((await rectOf("forward"))!), centre((await rectOf("start"))!));
    await page.waitForTimeout(500);
    expect((await replay()).position).toBe(12);

    // The title bar's menu button.
    await page.touchscreen.tap(375 - 28, 20);
    const menu = page.locator("mc-replay-menu");
    for (const key of [
      ...["share", "export", "exportLog", "inspect", "prevMoment", "nextMoment", "move"],
      ...["settings", "music", "report", "darkMode", "language", "close"],
    ]) {
      await expect(menu.locator(`[data-stop="${key}"]`), key).toBeVisible();
    }
    await menu.locator('[data-stop="prevMoment"]').tap();
    await expect(menu).toHaveCount(0);
    await expect.poll(async () => (await replay()).position).toBeLessThan(12);

    // Escape closes the menu alone, and the replay goes on under it.
    await page.keyboard.press("o");
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await page.keyboard.press("o");
    await menu.locator('[data-stop="inspect"]').tap();
    await expect.poll(async () => (await replay()).inspecting).toBe(true);
    expect(errors).toEqual([]);
  });
}
