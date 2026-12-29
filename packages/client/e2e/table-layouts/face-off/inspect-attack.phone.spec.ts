/** "Attack it" on an enemy's Inspect sheet (#659): the enemy is picked already, so only who attacks is asked. */
import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { centre, splashGone } from "../shared.js";
import { keepLayout } from "./helpers.js";

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`a minion is attacked from its Inspect sheet at ${size.width}x${size.height}`, async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=6&enemies=1", { landing: "Board" });
    await splashGone(page);
    await settle(page);
    const press = async (key: string) => {
      const at = centre((await waitFor(() => focusRect(page, key), key))!);
      await page.touchscreen.tap(at.x, at.y);
      await settle(page);
    };
    const [enemy, hero] = await gameFacts<[string, string]>(
      page,
      `(s) => [
        s.game.players[0].playArea.find((id) => s.game.cardPool[s.game.instances[id].cardId].type === "minion"),
        s.game.players[0].identity.instanceId,
      ]`,
    );
    const attackIt = page.getByRole("button", { name: "Attack it" });

    // Into hero form, who can attack.
    await press("basic:changeForm");
    await press(`card:${enemy}`);
    await attackIt.tap();
    await waitFor(() => page.evaluate(() => !window.__mcGame!.scene.isActive("Inspect")), "the sheet to close");
    await settle(page);
    // More than one could go: who does is the one question left.
    if (await page.evaluate(() => window.__mcBoardDebug!.selectionKind() === "choosingSource"))
      await press(`card:${hero}`);
    const onTable = `(s) => s.game.players[0].playArea.includes("${enemy}") && !s.game.instances["${enemy}"].damage`;
    await waitFor(async () => !(await gameFacts<boolean>(page, onTable)), "the attack to reach that minion");
    expect(errors).toEqual([]);
  });
