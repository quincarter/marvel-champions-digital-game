import { expect, test } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { teamUpGone } from "../layout-helpers.js";
import { facts, finger, stops } from "../shared.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

/** Your crowded cards on the mat (#659): a swipe over them thumbs through a stack, and picks or opens no card. */
for (const touch of [true, false])
  test.describe(touch ? "by touch" : "by mouse", () => {
    test.use({ hasTouch: touch, viewport: { width: 1180, height: 820 } });
    test("swiping your row of cards picks none", async ({ page }) => {
      const errors = trackPageErrors(page);
      await keepLayout(page);
      await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
      await laidOut(page);
      await teamUpGone(page);
      if (!touch) await page.mouse.move(590, 60);
      await settle(page);
      const before = await facts(page);
      const allies = await gameFacts<string[]>(
        page,
        "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'ally')",
      );
      const row = async () =>
        (await stops(page))
          .filter(([key]) => allies.includes(key.replace("card:", "")))
          .sort(([, a], [, b]) => a.x - b.x);
      const front = async () => [...(await row())].sort(([, a], [, b]) => b.width - a.width)[0]![0];
      const [first, last] = [await front(), centre((await row()).at(-1)![1])];
      const to = { x: last.x - 80, y: last.y };
      if (touch) await (await finger(page)).swipe(last, to, 20);
      else {
        await page.mouse.move(last.x, last.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 8 });
        await page.mouse.up();
      }
      await page.waitForTimeout(700);
      expect(await front(), "another ally in front").not.toBe(first);
      expect(await activeScenes(page)).not.toContain("InspectOverlay");
      expect(await focusRect(page, "strip:close:ally"), "nothing fanned out").toBeNull();
      const { scenes, game } = await facts(page);
      expect({ scenes, game }).toEqual({ scenes: before.scenes, game: before.game });
      expect(errors).toEqual([]);
    });
  });
