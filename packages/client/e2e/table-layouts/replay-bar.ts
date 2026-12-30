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
      ...["log", "settings", "music", "report", "darkMode", "language", "close"],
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

  test("upright, a pad press in the music player opened from the menu leaves the replay alone", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 375, height: 667 });
    const errors = trackPageErrors(page);
    await page.addInitScript(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
      const id = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";
      const pad = { id, index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons, timestamp: 0 };
      navigator.getGamepads = () => [pad] as unknown as Gamepad[];
      (window as unknown as { __hold(index: number, on: boolean): void }).__hold = (index, on) => {
        buttons[index] = { pressed: on, value: on ? 1 : 0, touched: on };
        pad.timestamp = performance.now();
      };
    });
    await keepLayoutIn(page, layout);
    await openApp(page, "screen=replay&commands=12", { landing: "Board" });
    type Hook = { rect(id: string): Rect | null; state(): { position: number; speed: number } };
    const replay = () =>
      page.evaluate(() => (window as unknown as { __mcReplayDebug?: Hook }).__mcReplayDebug?.state() ?? null);
    await waitFor(replay, "the replay's controls");
    await settle(page);
    await page.evaluate(() => {
      const event = new Event("gamepadconnected");
      window.dispatchEvent(Object.assign(event, { gamepad: navigator.getGamepads()[0] }));
    });
    const press = async (index: number) => {
      const hold = (on: boolean) =>
        page.evaluate(
          ([at, down]) => (window as unknown as { __hold(i: number, on: boolean): void }).__hold(at, down),
          [index, on] as const,
        );
      await hold(true);
      await page.waitForTimeout(120);
      await hold(false);
      await page.waitForTimeout(400);
    };
    await page.touchscreen.tap(375 - 28, 20);
    await page.locator('mc-replay-menu [data-stop="music"]').tap();
    const music = page.locator("mc-music-player");
    await expect(music).toBeVisible();
    const before = await replay();
    // RB steps and Y changes the speed on the bar; B leaves the replay there, and here closes the player alone.
    await press(5);
    await press(3);
    expect(await replay()).toEqual(before);
    await press(1);
    await expect(music).toHaveCount(0);
    expect(await replay()).toEqual(before);
    expect(errors).toEqual([]);
  });

  test("upright, the menu opens the game log where the title bar has no room for its line", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 375, height: 667 });
    const errors = trackPageErrors(page);
    await keepLayoutIn(page, layout);
    // Baron Zemo's Evidence button takes the line's place.
    await openApp(page, "screen=replay&commands=12&scenario=baron-zemo", { landing: "Board" });
    await waitFor(() => zoneRect(page, "villain"), "the table of this layout", 30_000);
    await settle(page);
    type Hook = { logTickerRect(): Rect | null; logOpen(): boolean };
    const log = () =>
      page.evaluate(() => {
        const board = (window as unknown as { __mcBoardDebug: Hook }).__mcBoardDebug;
        return { line: board.logTickerRect() !== null, open: board.logOpen() };
      });
    expect(await log()).toEqual({ line: false, open: false });
    await page.touchscreen.tap(375 - 28, 20);
    await page.locator('mc-replay-menu [data-stop="log"]').tap();
    await expect.poll(async () => (await log()).open).toBe(true);
    // Turned on its side, the phone has a bar with everything on it, and an open menu goes.
    await page.touchscreen.tap(375 - 28, 20);
    await expect(page.locator("mc-replay-menu")).toBeVisible();
    await page.setViewportSize({ width: 667, height: 375 });
    await expect(page.locator("mc-replay-menu")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
