import { expect, test, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";

/**
 * Battle banter (#1681): in a one-off game a real attack that takes the villain under half their hit points draws one
 * remark, which leaves by itself; with the setting off the same attack draws nothing. The suite turns banter
 * off for every spec, so this one lifts that switch and writes its own settings. Damage is first placed by Manual
 * adjust to just above half.
 */

type Story = { id: string; shape: "strip" | "bubble" };
type Debug = { story(): Story | null };

const story = (page: Page): Promise<Story | null> =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.story() ?? null);

const withStore = <T>(page: Page, body: string): Promise<T> =>
  page.evaluate(async (source) => {
    const { appSession } = await import("/src/session.ts");
    return await new Function("store", `return (async () => {${source}})()`)(appSession().store);
  }, body) as Promise<T>;

const settleChoices = (page: Page): Promise<void> =>
  withStore(
    page,
    `for (let i = 0; i < 20; i++) { const l = store.state.legal?.actions; if (l?.kind !== "choice") return; await store.resolveChoice(l.choice.options.slice(0, l.choice.minSelections).map((o) => o.optionId)); }`,
  );

/** A one-off Rhino game, then She-Hulk's basic attack across half of Rhino's hit points. */
async function attackAcrossHalf(page: Page, banter: boolean): Promise<void> {
  await installPageHelpers(page);
  await page.addInitScript((battleBanter) => {
    window.localStorage.removeItem("mc-e2e-no-banter");
    window.localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, battleBanter, villainAutoAdvance: "on", flipEncounterCards: false }),
    );
  }, banter);
  await page.goto("/?screen=board");
  await withStore(
    page,
    `await store.start({ scenarioId: "rhino", difficulty: "standard", players: [{ starterDeckId: "core-she-hulk-aggression" }], seed: 5 });`,
  );
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await settleChoices(page);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const send = (command: string): Promise<void> =>
    withStore(
      page,
      `const game = store.state.game; const me = store.state.perspectiveId;
       const actions = store.state.legal.actions.kind === "turn" ? store.state.legal.actions.legal : [];
       await store.dispatch(${command});
       if (store.state.error) throw new Error(JSON.stringify(store.state.error));`,
    );
  // She-Hulk's flip asks whether to use her response: declined with the fewest picks.
  await send(`actions.find((a) => a.action.kind === "changeForm").example`);
  await settleChoices(page);
  // Standard stage I in a solo game is 14 hit points, and She-Hulk attacks for 3: leave the villain 8.
  await send(
    `{ type: "adjust", playerId: me, adjustment: { kind: "damage", instanceId: game.activeVillainId, amount: 6 - game.instances[game.activeVillainId].damage } }`,
  );
  expect(await story(page), "nothing said at half or above").toBeNull();
  await send(
    `{ ...actions.find((a) => a.action.kind === "basicAttack").example, targetInstanceId: game.activeVillainId }`,
  );
  await settleChoices(page);
}

test("a villain taken under half draws a remark that leaves by itself", async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await attackAcrossHalf(page, true);
  const shown = await waitFor(() => story(page), "the remark", 30_000);
  expect(shown.id).toContain("reaction:villainHalf");
  expect(shown.shape).toBe(info.project.name === "phone" ? "strip" : "bubble");
  await waitFor(async () => (await story(page)) === null, "it leaves by itself", 20_000);
  expect(errors).toEqual([]);
});

test("with Battle banter off the same attack says nothing", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await attackAcrossHalf(page, false);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  // Longer than a waiting line is kept, so one that was coming would have come.
  await page.waitForTimeout(5000);
  expect(await story(page)).toBeNull();
  expect(errors).toEqual([]);
});
