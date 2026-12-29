import { expect, test } from "@playwright/test";
import { focusRect, waitFor, zoneRect } from "../../helpers.js";
import { installPad, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { unreached } from "../layout-helpers.js";
import { centre, hoverShown, keepLayout, newGame } from "./helpers.js";

/** An environment with a goal lies as a wide picture tile under the schemes, not among the enemies (#659). */

for (const size of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]) {
  test(`the Bell Tower is a tile under the main scheme at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await installPad(page);
    await keepLayout(page);
    await openApp(page, "unlock=all");
    await newGame(page, "venom");
    const tower = await gameFacts<string>(
      page,
      "(s) => s.game.villainArea.find((id) => s.game.instances[id].cardId === '27077a')",
    );
    const tile = await waitFor(() => focusRect(page, `card:${tower}`), "the tower's tile");

    expect(tile.width).toBeGreaterThan(tile.height * 2);
    const schemes = (await zoneRect(page, "threat"))!;
    expect(tile.x).toBeGreaterThanOrEqual(schemes.x - 1);
    expect(tile.x + tile.width).toBeLessThanOrEqual(schemes.x + schemes.width + 1);

    await page.mouse.move(centre(tile).x, centre(tile).y);
    await waitFor(async () => ((await hoverShown(page)) === tower ? true : null), "the card under the mouse");

    await padWake(page);
    expect(await unreached(page)).not.toContain(`card:${tower}`);

    await page.mouse.click(centre(tile).x, centre(tile).y);
    const inspected = () =>
      page.evaluate(() => {
        const { sys } = window.__mcGame!.scene.getScene("InspectOverlay");
        return sys.isActive() ? (sys.settings.data as { instanceId: string }).instanceId : null;
      });
    await waitFor(async () => ((await inspected()) === tower ? true : null), "the card opened");
  });
}
