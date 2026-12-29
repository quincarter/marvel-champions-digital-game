import { expect, test } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { teamUpGone } from "../layout-helpers.js";
import { centre, facts, finger, stops } from "../shared.js";
import { keepLayout } from "./helpers.js";

/**
 * Crowded cards on Face-off's wide tables (#659) lie in stacks and never scroll: a swipe over one thumbs through it, a
 * swipe over the schemes does nothing, and neither picks nor opens a card where it lifts.
 */
for (const touch of [true, false])
  test.describe(touch ? "by touch" : "by mouse", () => {
    test.use({ hasTouch: touch, viewport: { width: 1180, height: 820 } });
    test("swiping your supports and the schemes picks none", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await keepLayout(page);
      await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
      await teamUpGone(page);
      if (!touch) await page.mouse.move(590, 60);
      const idsOf = (type: string) =>
        gameFacts<string[]>(
          page,
          `(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === '${type}')`,
        );
      const supports = await waitFor(async () => {
        const ids = await idsOf("support");
        return ids.length > 1 ? ids : null;
      }, "the supports");
      const row = async () =>
        (await stops(page))
          .filter(([key]) => supports.includes(key.replace("card:", "")))
          .sort(([, a], [, b]) => a.x - b.x);
      await waitFor(async () => ((await row()).length > 1 ? true : null), "their stack");
      await settle(page);
      const before = await facts(page);
      const front = async () => [...(await row())].sort(([, a], [, b]) => b.width - a.width)[0]![0];
      const swipe = async (from: { x: number; y: number }, by: number) => {
        const to = { x: from.x - by, y: from.y };
        if (touch) await (await finger(page)).swipe(from, to, 20);
        else {
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x, to.y, { steps: 8 });
          await page.mouse.up();
        }
        await page.waitForTimeout(700);
        expect(await activeScenes(page)).not.toContain("InspectOverlay");
        const { scenes, game } = await facts(page);
        expect({ scenes, game }).toEqual({ scenes: before.scenes, game: before.game });
      };

      const first = await front();
      await swipe(centre((await row()).at(-1)![1]), 80);
      expect(await front(), "another support in front").not.toBe(first);
      expect(await focusRect(page, "strip:close:support"), "nothing fanned out").toBeNull();

      const scheme = await gameFacts<string>(page, "(s) => s.game.mainScheme.instanceId");
      await swipe(centre((await focusRect(page, `card:${scheme}`))!), -200);
      expect(errors).toEqual([]);
    });
  });
