import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, settle, waitFor, waitForText } from "./helpers.js";
import { keepLayoutIn } from "./table-layouts/layout-helpers.js";
import {
  clickStop,
  installWave6Helpers,
  routeStops,
  skipVillainPhase,
  trackErrors,
  waitForScene,
} from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Losing a campaign issue on a new table (#659): the table tears open where it stands, the loss is in the log at once,
 * and the ways on lead straight to their screens. The Classic table still goes to Game over.
 */

const LOST = "CampaignLostOverlay";

async function openBattle(page: Page, tableLayout: string, view: "Board" | "SetupDeal" = "Board"): Promise<void> {
  await keepLayoutIn(page, tableLayout);
  await installWave6Helpers(page);
  await openApp(
    page,
    `screen=campaign-battle&campaign=gmw&stop=afterIssue1${view === "SetupDeal" ? "&view=setup" : ""}`,
    {
      landing: view,
    },
  );
}

async function lose(page: Page, tableLayout: string): Promise<void> {
  await openBattle(page, tableLayout);
  await page.evaluate(async () => {
    const { appSession } = await import("/src/session.ts" as string);
    const { store } = appSession();
    await store.dispatch({ type: "concede", playerId: store.state.game.firstPlayerId });
  });
}

/** How each attempt in the campaign's log ended. */
const outcomes = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const { campaignService } = await import("/src/session.ts" as string);
    const [run] = await campaignService().storage.list();
    return (await campaignService().load(run.id)).history.map((entry: { outcome: string }) => entry.outcome);
  });

const ways = async (page: Page): Promise<string[]> => ((await routeStops(page, LOST))?.stops ?? []).map((s) => s.key);

/** Takes a way on. The page takes no press for its first half second. */
async function take(page: Page, way: string): Promise<void> {
  await page.waitForTimeout(800);
  await clickStop(page, way, LOST);
}

test("a lost issue tears the Playmat open, is logged once, and leads to its Briefing", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await lose(page, "playmat");
  await expect
    .poll(() => ways(page), { timeout: 30_000 })
    .toEqual(["again", "edit-decks", "map", "same-hands", "result"]);
  const lost = page.locator("mc-lost-issue");
  await expect(lost).toContainText("Issue #2");
  await expect(lost).toContainText("The Collector");
  // The table is still there under it, with nothing else over it.
  expect(await activeScenes(page)).toEqual(expect.arrayContaining(["Board", LOST]));
  expect((await activeScenes(page)).filter((key) => /GameOver|Choice|TeamUp/.test(key))).toEqual([]);
  expect((await outcomes(page)).filter((outcome) => outcome === "lost")).toHaveLength(1);
  await take(page, "again");
  // The Briefing, or the Market it sends a run on to that has not shopped yet.
  await waitFor(
    async () => (await activeScenes(page)).some((key) => /^Campaign(Briefing|Market)/.test(key)) || null,
    "the lost issue's Briefing",
    40_000,
  );
  await expect(lost).toHaveCount(0);
  expect(errors).toEqual([]);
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

test("from Face-off's lost issue the result opens, and Continue goes on to the logged Rewind", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await lose(page, "face-off");
  await expect.poll(() => ways(page), { timeout: 30_000 }).toContain("result");
  await take(page, "result");
  await waitForScene(page, "GameOver", 40_000);
  await clickText(page, "Continue the campaign", { sceneKey: "GameOver" });
  await waitForScene(page, "CampaignRewind", 40_000);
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

test("a swipe of the ways on that lifts over one of them presses nothing", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "touch");
  test.setTimeout(120_000);
  // Too low for all of them at once.
  await page.setViewportSize({ width: 568, height: 230 });
  await lose(page, "playmat");
  await expect.poll(() => ways(page), { timeout: 30_000 }).toContain("again");
  const list = page.locator("mc-lost-issue .ways");
  expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  const box = (await list.boundingBox())!;
  const x = box.x + box.width / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, y?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: y === undefined ? [] : [{ x, y, id: 1 }],
    });
  await touch("touchStart", box.y + box.height - 20);
  for (let i = 1; i <= 8; i++) await touch("touchMove", box.y + box.height - 20 - i * 14);
  await touch("touchEnd");
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await settle(page);
  expect(await activeScenes(page)).toEqual(expect.arrayContaining(["Board", LOST]));
  expect(await page.locator("mc-lost-issue").evaluate((el) => el.hasAttribute("leaving"))).toBe(false);
});

test("the Classic table still goes to Game over, with the loss not yet logged", async ({ page }) => {
  test.setTimeout(120_000);
  await lose(page, "classic");
  await waitForScene(page, "GameOver", 40_000);
  expect(await outcomes(page)).not.toContain("lost");
});
