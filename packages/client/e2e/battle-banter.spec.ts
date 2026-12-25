import { expect, test, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";

/**
 * Battle banter (#1681): in a one-off game the real attack that takes the villain under half their hit points draws one
 * remark, which leaves by itself and takes no press; with the setting off the same game draws nothing. The suite's
 * settings have banter off, so this one writes its own.
 */

type Rect = { x: number; y: number; width: number; height: number };
type Story = { id: string; shape: "strip" | "bubble"; rects: Rect[]; parts: Rect[] };
type Debug = { story(): Story | null; logOpen(): boolean };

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

/** Closes the villain phase's telling, if it is up: a remark waits behind it. */
async function clearTable(page: Page): Promise<void> {
  await settleChoices(page);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  if ((await activeScenes(page)).includes("VillainPhaseOverlay")) await page.keyboard.press("Escape");
}

/**
 * A one-off Rhino game (14 hit points), played up to She-Hulk's third basic attack of 3, the one that takes him under
 * half: seed 8 leaves him at 8 after two. Returns that attack.
 */
async function upToTheAttack(page: Page, banter: boolean): Promise<() => Promise<void>> {
  await installPageHelpers(page);
  await page.addInitScript((battleBanter) => {
    // A tip goes before a remark, and the villain phases here would raise some.
    window.localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
    window.localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, battleBanter, villainAutoAdvance: "on", flipEncounterCards: false }),
    );
  }, banter);
  await page.goto("/?screen=board");
  await withStore(
    page,
    `await store.start({ scenarioId: "rhino", difficulty: "standard", players: [{ starterDeckId: "core-she-hulk-aggression" }], seed: 8 });`,
  );
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await clearTable(page);
  const send = async (command: string): Promise<void> => {
    await withStore(
      page,
      `const game = store.state.game;
       const actions = store.state.legal.actions.kind === "turn" ? store.state.legal.actions.legal : [];
       await store.dispatch(${command});
       if (store.state.error) throw new Error(JSON.stringify(store.state.error));`,
    );
    await clearTable(page);
  };
  const attack = `{ ...actions.find((a) => a.action.kind === "basicAttack").example, targetInstanceId: game.activeVillainId }`;
  const endTurn = `actions.find((a) => a.action.kind === "endTurn").example`;
  await send(`actions.find((a) => a.action.kind === "changeForm").example`);
  for (let turn = 0; turn < 2; turn++) {
    await send(attack);
    await send(endTurn);
  }
  // Whatever the villain phases drew has left.
  await waitFor(async () => (await story(page)) === null, "the table quiet", 20_000);
  return () => send(attack);
}

test("a villain taken under half draws a remark that leaves by itself", async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const attack = await upToTheAttack(page, true);
  await attack();
  const shown = await waitFor(() => story(page), "the remark", 30_000);
  expect(shown.id).toContain("reaction:villainHalf");
  const phone = info.project.name === "phone";
  expect(shown.shape).toBe(phone ? "strip" : "bubble");
  // A remark takes no press, strip or bubble.
  expect(shown.rects).toEqual([]);
  // A press through it reaches what is under: a strip stands on the log line, which opens the log.
  if (shown.shape === "strip") {
    const under = shown.parts[0]!;
    const x = under.x + under.width / 2;
    const y = under.y + under.height / 2;
    if (phone) await page.touchscreen.tap(x, y);
    else await pressAt(page, x, y);
    await waitFor(
      () => page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.logOpen() || null),
      "the log under the remark opens",
    );
    await page.keyboard.press("Escape");
  }
  await waitFor(async () => (await story(page)) === null, "it leaves by itself", 20_000);
  expect(errors).toEqual([]);
});

test("with Battle banter off the same attack says nothing", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const attack = await upToTheAttack(page, false);
  await attack();
  // Longer than a waiting line is kept, so one that was coming would have come.
  await page.waitForTimeout(5000);
  expect(await story(page)).toBeNull();
  expect(errors).toEqual([]);
});
