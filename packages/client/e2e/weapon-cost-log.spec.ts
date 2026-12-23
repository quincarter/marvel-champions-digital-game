import { expect, test } from "@playwright/test";
import { activeScenes, installPageHelpers, pressAt, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { hook, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1655: the log after Universal Weapon's "take 2 damage and deal yourself 1 facedown encounter card →". The
 * `weapon-cost` dev fixture (`store/dev-weapon-cost-game.ts`) has Groot against Ronan with Armor Plating in play. The
 * first use has Armor Plating prevent the damage, so the cost is unpaid and the log says so; the second pays it, and the
 * weapon is named though its own ability has shuffled it into the encounter deck by then.
 */

test("the log names Universal Weapon, what prevented its damage, and a cost left unpaid", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=weapon-cost");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 120_000);
  await settle(page);

  await page.evaluate(async () => {
    const { store } = ((await import("/src/session.ts")) as any).appSession();
    for (const prevent of [true, false]) {
      const weapon = store.state.legal.actions.legal.find(
        (e: any) => e.example?.abilityId === "16109.universal-weapon-action",
      );
      await store.dispatch(weapon.example);
      for (let guard = 0; guard < 20 && store.state.game.pendingChoice; guard++) {
        const choice = store.state.game.pendingChoice;
        const plating = choice.options.find((o: any) => o.optionId.includes("16162.armor-plating-interrupt"));
        const picks = prevent && plating ? [plating] : choice.options.slice(0, choice.minSelections);
        await store.resolveChoice(picks.map((o: any) => o.optionId));
      }
    }
  });
  await settle(page);

  const ticker = await waitFor(
    () => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect"),
    "the log's line in the title bar",
  );
  if (phone) await page.touchscreen.tap(ticker.x + ticker.width / 2, ticker.y + ticker.height / 2);
  else await pressAt(page, ticker.x + ticker.width / 2, ticker.y + ticker.height / 2);
  await settle(page);
  const log = page.locator("#mc-ui [data-scene=Board] mc-game-log");
  await expect(log.getByText("GAME LOG")).toBeVisible();
  for (const line of [
    "Armor Plating prevents 2 damage to Groot.",
    "Universal Weapon's cost was not paid: 0 of its 2 damage was taken, so what it pays for does not happen.",
    "Groot took 2 damage from Universal Weapon.",
  ]) {
    await expect(log.getByText(line).first()).toBeVisible();
  }
  await expect(log.getByText("from a facedown card")).toHaveCount(0);

  const name = `weapon-cost-log-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
