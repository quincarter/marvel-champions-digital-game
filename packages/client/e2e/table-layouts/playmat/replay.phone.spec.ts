/** Watching a replay on a phone: its controls run along the foot of the screen, over no card, and a tap steps the game. */
import { expect, test } from "@playwright/test";
import { settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

const CONTROLS = ["back", "play", "forward", "inspect", "speed", "share", "exportLog", "export", "exit", "seek"];

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
]) {
  test(`at ${size.width}x${size.height} a replay's controls are all in reach, and step the game`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "screen=replay&commands=12", { landing: "Board" });
    await laidOut(page);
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
    for (const key of CONTROLS) {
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
