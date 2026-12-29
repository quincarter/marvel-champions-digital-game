import { expect, test } from "@playwright/test";
import { activeScenes, settle, waitForText } from "../../helpers.js";
import { clickStop, routeStops, skipVillainPhase, trackErrors, waitForScene } from "../../wave6-helpers-a.js";
import { LOST, openBattle, outcomes, take, tearsOpen, ways } from "../lost-issue.js";

test("a lost issue tears the table open, is logged once, and leads to its Briefing", async ({ page }) => {
  test.setTimeout(120_000);
  await tearsOpen(page, "playmat");
});

test("an issue lost in the villain phase waits for its recap, then tears the table open", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await openBattle(page, "playmat");
  // The same battle with its main scheme about to fill, which the villain's own turn does.
  await page.evaluate(async () => {
    const session = await import("/src/session.ts" as string);
    const { DevStateHost } = await import("/src/engine/dev-state-host.ts" as string);
    const { gameDeps } = await import("/src/content/game-deps.ts" as string);
    const { game, config } = session.appSession().store.state;
    const id = game.mainScheme.instanceId;
    const instances = { ...game.instances, [id]: { ...game.instances[id], threat: 19 } };
    session.useDevHost(new DevStateHost({ ...game, instances }, gameDeps()));
    const { store } = session.appSession();
    await store.start(config);
    const answer = async (): Promise<void> => {
      for (let guard = 0; guard < 60 && store.state.legal?.actions.kind === "choice"; guard++) {
        const { options, minSelections } = store.state.legal.actions.choice;
        await store.resolveChoice(options.slice(0, minSelections).map((o: { optionId: string }) => o.optionId));
      }
    };
    await answer();
    const scenes = window.__mcGame!.scene;
    for (const scene of scenes.getScenes(true)) scenes.stop(scene.sys.settings.key);
    scenes.start("Board");
    Object.assign(window, {
      __endTurns: async () => {
        for (let turn = 0; turn < 4 && !store.state.game.outcome; turn++) {
          const end = store.state.legal?.actions.legal?.find(
            (each: { action: { kind: string } }) => each.action.kind === "endTurn",
          );
          if (!end) break;
          await store.dispatch(end.example);
          await answer();
        }
        return store.state.game.outcome?.result ?? null;
      },
    });
  });
  await waitForScene(page, "Board", 20_000);
  await settle(page);
  const result = await page.evaluate(() =>
    (window as unknown as { __endTurns(): Promise<string | null> }).__endTurns(),
  );
  expect(result).toBe("loss");
  await expect
    .poll(
      async () => {
        const open = await activeScenes(page);
        if (open.includes("VillainPhaseOverlay") && !open.includes(LOST)) await skipVillainPhase(page);
        return open.includes(LOST) ? ways(page) : [];
      },
      { timeout: 60_000 },
    )
    .toContain("again");
  expect((await outcomes(page)).filter((outcome) => outcome === "lost")).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("an issue conceded from Pause while the table is being set tears that table open", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await openBattle(page, "playmat", "SetupDeal");
  await waitForText(page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 60_000 });
  await page.keyboard.press("Escape");
  await waitForScene(page, "PauseOverlay", 20_000);
  await expect
    .poll(
      async () => {
        const keys = (await routeStops(page, "PauseOverlay"))?.stops.map((stop) => stop.key) ?? [];
        if (!keys.includes("concede-confirm-yes"))
          await clickStop(page, "concede", "PauseOverlay").catch(() => undefined);
        return keys.includes("concede-confirm-yes");
      },
      { timeout: 30_000, intervals: [1000] },
    )
    .toBe(true);
  await clickStop(page, "concede-confirm-yes", "PauseOverlay");
  await expect.poll(() => ways(page), { timeout: 30_000 }).toContain("again");
  const open = await activeScenes(page);
  expect(open).toContain("SetupDeal");
  expect(open.filter((key) => /GameOver|Choice|Pause/.test(key))).toEqual([]);
  // Two heroes: the page that has both decks.
  await take(page, "edit-decks");
  await waitForScene(page, "CampaignDossier", 40_000);
  await expect(page.getByText("◂ Rewind")).toBeVisible();
  await page.keyboard.press("Escape");
  await waitForScene(page, "CampaignRewind", 40_000);
  expect((await outcomes(page)).filter((outcome) => outcome === "lost")).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("a game whose campaign is gone goes to Game over instead", async ({ page }) => {
  test.setTimeout(120_000);
  await openBattle(page, "playmat");
  await page.evaluate(async () => {
    const { appSession, campaignService } = await import("/src/session.ts" as string);
    const { storage } = campaignService();
    for (const run of await storage.list()) await storage.setStatus(run.id, "abandoned");
    const { store } = appSession();
    await store.dispatch({ type: "concede", playerId: store.state.game.firstPlayerId });
  });
  await waitForScene(page, "GameOver", 40_000);
});
