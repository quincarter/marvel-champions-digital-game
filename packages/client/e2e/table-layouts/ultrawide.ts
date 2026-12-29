import { expect, test, type Page } from "@playwright/test";
import { pressAt, settle, trackPageErrors } from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn, rectOf } from "./layout-helpers.js";
import { opened } from "./second-villain.js";
import { cardRect, centre, expectOnScreen } from "./shared.js";

const SIZES = [
  { width: 2560, height: 1080 },
  { width: 3440, height: 1440 },
  { width: 5120, height: 1440 },
] as const;

/**
 * An ultrawide table (#659): the other villains stand in one row as large cards beside the minions, none larger than the
 * active villain's own. `also` checks what only one layout has.
 */
export function ultrawideTable(layout: string, also: (page: Page, others: readonly Rect[]) => Promise<void>): void {
  for (const size of SIZES)
    test(`the other villains use the room of an ultrawide table at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize(size);
      const errors = trackPageErrors(page);
      await keepLayoutIn(page, layout);
      await openApp(page, "screen=board&unlock=all&fixture=villains&scenario=breakout&heroes=1&minions=1", {
        landing: "Board",
      });
      await settle(page);
      const { active, others, minions } = await gameFacts<{ active: string; others: string[]; minions: string[] }>(
        page,
        `({ game }) => ({
          active: game.activeVillainId,
          others: game.villains.map((v) => v.instanceId).filter((id) => id !== game.activeVillainId),
          minions: game.players[0].playArea.filter((id) => game.cardPool[game.instances[id].cardId].type === "minion"),
        })`,
      );
      const rects = await Promise.all(others.map((id) => cardRect(page, id)));
      expect(rects.length).toBeGreaterThan(1);
      const [first] = rects;
      const his = await cardRect(page, active);
      for (const rect of rects) {
        expectOnScreen(page, rect, "another villain");
        expect([rect.y, rect.width, rect.height]).toEqual([first!.y, first!.width, first!.height]);
        // A portrait card, not the low tile a narrower table folds them into.
        expect(rect.height).toBeGreaterThan(rect.width);
        expect(rect.width).toBeGreaterThan(170);
        expect(rect.height).toBeLessThanOrEqual(his.height);
      }
      const row = await rectOf(page, "enemies");
      const minion = await cardRect(page, minions[0]!);
      for (const rect of [...rects, minion]) {
        expect(rect.x).toBeGreaterThanOrEqual(row.x - 1);
        expect(rect.x + rect.width).toBeLessThanOrEqual(row.x + row.width + 1);
      }
      expect(rects.every((rect) => rect.x + rect.width <= minion.x || rect.x >= minion.x + minion.width)).toBe(true);
      await also(page, rects);
      const at = centre(rects.at(-1)!);
      await pressAt(page, at.x, at.y);
      await opened(page, others.at(-1)!, "the pressed villain");
      expect(errors).toEqual([]);
    });
}
