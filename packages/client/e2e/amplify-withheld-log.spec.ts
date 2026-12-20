import { expect, test } from "@playwright/test";
import { activeScenes, installPageHelpers, pressAt, settle, waitFor } from "./helpers.js";
import { skipVillainPhase, trackErrors } from "./wave6-helpers-a.js";
import { hook, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1538: since FFG's December 4, 2026 ruling (Ruling 4), an amplify icon adds nothing to a boost card its own
 * Boost moves out before the count. The `amplify-withheld` dev fixture (`store/dev-amplify-withheld-game.ts`) has
 * Elektra in hero form against Rhino, Ninja Stars on top of the encounter deck and Ruler of Limbo's amplify icon in
 * play. Elektra defends Rhino's attack, so Ninja Stars' Boost draws 2 and shuffles it into the Ninja deck: its flip
 * line still shows the icon it turned up with, and the next line says the amplify icon added nothing to it.
 */

test("the log says Ninja Stars' amplify icon added nothing once its Boost moved it away", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "on", boostSpotlight: "off", encounterSpotlight: "off" }),
    ),
  );
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=amplify-withheld");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 120_000);
  await settle(page);

  // End the turn and answer the villain phase through the store: Elektra defends, every other choice its fewest picks.
  const events = await page.evaluate(async () => {
    const { store } = ((await import("/src/session.ts")) as any).appSession();
    const seen: string[] = [];
    const legal = store.state.legal.actions;
    await store.dispatch(legal.legal.find((e: any) => e.action.kind === "endTurn").example);
    for (let guard = 0; guard < 40; guard++) {
      seen.push(...store.state.lastEvents.map((e: any) => e.type));
      const game = store.state.game;
      if (game.step.phase === "player" && game.round > 1) break;
      const choice = game.pendingChoice;
      if (!choice) break;
      const hero = game.players[0].identity.instanceId;
      const defend =
        choice.prompt.kind === "declareDefender"
          ? choice.options.find((o: any) => o.ref.kind === "card" && o.ref.instanceId === hero)
          : null;
      const picks = defend ? [defend] : choice.options.slice(0, choice.minSelections);
      await store.resolveChoice(picks.map((o: any) => o.optionId));
    }
    return seen;
  });
  expect(events).toContain("boostAmplifyWithheld");

  // The walkthrough stops for each decision it replays: continue (or skip) until it closes.
  await waitFor(
    async () => {
      if (!(await activeScenes(page)).includes("VillainPhaseOverlay")) return true;
      await skipVillainPhase(page);
      await settle(page, { quietMs: 300, maxMs: 2000 });
      return null;
    },
    "the villain phase walkthrough closes",
    120_000,
  );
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
  await expect(log.getByText("Boost: Ninja Stars, 1 icon for Rhino.").first()).toBeVisible();
  await expect(
    log
      .getByText("Ninja Stars left Rhino's boost cards before the count, so the amplify icon adds nothing to it.")
      .first(),
  ).toBeVisible();

  const name = `amplify-withheld-log-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
