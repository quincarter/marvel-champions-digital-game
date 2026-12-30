import { expect, type Page } from "@playwright/test";
import { activeScenes, focusRect, isSceneUp, settle, trackPageErrors, waitFor, zoneRect } from "../helpers.js";
import { continueRect } from "../overlay-helpers.js";
import { gameFacts, hook, openApp, startGame, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";
import { cast, centre } from "./shared.js";
import { SCENE, manualPhase, playToPhase, shown } from "./villain-helpers.js";

/** The new tables' game log (#659), for the tests of every layout that shows it. */

export const tableLog = (page: Page, scene = "Board") => page.locator(`#mc-ui [data-scene=${scene}] mc-table-log`);

/**
 * Rhino against Spider-Man through two villain phases, to a turn with a move made: the store plays (nothing here is
 * about pressing the table), and the table draws and tells it all, each phase shown to its end.
 */
export async function playToThirdTurn(page: Page, layout: string, query = "unlock=all"): Promise<void> {
  await keepLayoutIn(page, layout);
  await openApp(page, query);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 2026 });
  const deadline = Date.now() + 90_000;
  let made: string | null = null;
  // Every second attack is defended, however long the table takes to show each.
  for (let asked = 0, turns = 0; made === null;) {
    if (Date.now() > deadline) throw new Error("the game did not get to a move in its third turn");
    const at = await page.evaluate(
      async (defend) => {
        const { appSession } = (await import("/src/session.ts" as string)) as {
          // The dev session, read as a player's client reads it.
          appSession: () => { store: any };
        };
        const store = appSession().store;
        const { game, legal } = store.state;
        if (!legal || legal.actions.kind === "none") return "wait";
        if (legal.actions.kind === "choice") {
          const { choice } = legal.actions;
          const hero = choice.options.find((o: any) => o.optionId === game.players[0].identity.instanceId);
          const attack = choice.prompt.kind === "declareDefender" && hero;
          const defends = attack && defend;
          await store.resolveChoice(
            defends ? [hero.optionId] : choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId),
          );
          return attack ? "defense" : "played";
        }
        return `turn ${game.round}`;
      },
      asked % 2 === 1,
    );
    if (at === "defense") asked++;
    if (at === "defense" || at === "played") continue;
    if (await isSceneUp(page, "VillainPhaseOverlay")) {
      const next = await continueRect(page);
      if (next) {
        const { x, y } = centre(next);
        await page.mouse.click(x, y);
      }
      await settle(page);
      if (at === "wait") continue;
      if (await isSceneUp(page, "VillainPhaseOverlay")) continue;
    }
    if (at === "wait") {
      await page.waitForTimeout(100);
      continue;
    }
    const last = at === "turn 3";
    const move = await page.evaluate(
      async (ends) => {
        const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: any } };
        const store = appSession().store;
        const entries = store.state.legal.actions.legal;
        const hero = store.state.game.players[0].identity.form === "hero";
        const wanted = ["changeForm", "basicThwart", "basicAttack", "playCard"];
        const move = entries.find(
          (e: any) => wanted.includes(e.action.kind) && !(e.action.kind === "changeForm" && hero),
        );
        const chosen = ends || !move ? entries.find((e: any) => e.action.kind === "endTurn") : move;
        await store.dispatch(chosen.example);
        return chosen.action.kind as string;
      },
      !last && turns % 4 === 3,
    );
    turns++;
    if (last && move !== "endTurn") made = move;
  }
  // What the tests of taking it back count on.
  expect(made).toBe("playCard");
  await waitFor(async () => !(await activeScenes(page)).includes("VillainPhaseOverlay"), "the table again");
  await settle(page);
}

/** Opens the log from the title bar's line, in the `scene` that shows it then. */
export async function openLog(page: Page, touch: boolean, scene = "Board"): Promise<void> {
  const line = await waitFor(() => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect"), "the log's line");
  const { x, y } = centre(line);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await tableLog(page, scene).waitFor({ state: "visible" });
  await settle(page);
}

/** The middle of a card in the hand that lies under `box`, in place while the log covers it. */
const cardUnder = async (page: Page, box: Rect) => {
  const [id] = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
  const card = id ? await focusRect(page, `card:${id}`) : null;
  if (!card) return null;
  const at = centre(card);
  return at.y > box.y && at.y < box.y + box.height ? at : null;
};

/**
 * The log opened over a villain phase docked along the foot has all of a phone's screen under the title bar, as it does
 * on the player's turn, and closing it gives the phase its dock back.
 */
export async function logFillsPhoneInPhase(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await manualPhase(page, layout);
  await openApp(page, "screen=villain-interrupt&unlock=all", { landing: SCENE });
  const log = tableLog(page, SCENE);
  const tap = async ({ x, y }: { x: number; y: number }) => {
    await page.touchscreen.tap(x, y);
    await settle(page);
  };
  for (const size of [
    { width: 412, height: 924 },
    { width: 860, height: 360 },
  ]) {
    await page.setViewportSize(size);
    await settle(page);
    const docked = await shown(page, "panelRect");
    expect(docked.y, "a dock along the foot").toBeGreaterThan(size.height / 2);
    await openLog(page, true, SCENE);

    const bar = (await zoneRect(page, "chrome"))!;
    const box = (await log.boundingBox())!;
    expect(box.y).toBeCloseTo(bar.y + bar.height, 0);
    expect(box.y + box.height).toBeCloseTo(size.height, 0);
    expect(box.width).toBeCloseTo(size.width, 0);

    // The hand card under the log takes no press. The log is one short line there.
    const card = await waitFor(() => cardUnder(page, box), "a hand card under the log");
    await tap(card);
    expect(await isSceneUp(page, "InspectOverlay")).toBe(false);
    await expect(log).toBeVisible();

    await tap(centre((await log.locator(".close").boundingBox())!));
    await expect(log).toBeHidden();
    expect(await shown(page, "panelRect"), "the phase again").toEqual(docked);
  }
  expect(errors).toEqual([]);
}

/** A short landscape table stands the log beside itself during the villain phase, and takes its dock back after. */
export async function logBesideShortTable(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 1024, height: 560 });
  await manualPhase(page, layout);
  await openApp(page, "screen=villain-interrupt&unlock=all", { landing: SCENE });
  const docked = await shown(page, "panelRect");
  await openLog(page, false, SCENE);
  const box = (await tableLog(page, SCENE).boundingBox())!;
  const bar = (await zoneRect(page, "chrome"))!;
  expect(box.y).toBeCloseTo(bar.y + bar.height, 0);
  expect(box.y + box.height).toBeCloseTo(560, 0);
  for (const id of Object.values(await cast(page))) {
    const card = (await focusRect(page, `card:${id}`))!;
    expect(card.x + card.width, "the table is whole beside the log").toBeLessThanOrEqual(box.x + 1);
  }
  await page.keyboard.press("Escape");
  await expect(tableLog(page, SCENE)).toBeHidden();
  expect(await shown(page, "panelRect"), "the phase again").toEqual(docked);
  expect(errors).toEqual([]);
}

/** Under a log that has the whole screen, a seat's View key turns no table: Escape then closes the log at once. */
export async function noSeatViewUnderLog(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  // "Show the table beside it" off: the whole table, its heroes included, is still laid out under the phase.
  await manualPhase(page, layout, { villainDockTable: false });
  await openApp(page, "screen=board&unlock=all&fixture=drones&seats=2", { landing: "Board" });
  await settle(page);
  await playToPhase(page);
  await settle(page);
  const peeked = () => gameFacts<string | null>(page, "(s) => s.peekSeat");
  const press = async (key: string) => {
    await page.keyboard.press(key);
    await settle(page);
  };
  // The key of the seat not in view, which has a table to turn to.
  const view = await gameFacts<string>(
    page,
    "(s) => `F${s.game.players.findIndex((p) => p.playerId !== s.perspectiveId) + 1}`",
  );
  await press(view);
  expect(await peeked()).not.toBeNull();
  await press("Escape");
  expect(await peeked()).toBeNull();

  // The phase lies over the title bar's line: its own LOG, by its key.
  await press("Shift+B");
  await expect(tableLog(page, SCENE)).toBeVisible();
  await press(view);
  expect(await peeked()).toBeNull();
  await press("Escape");
  await expect(tableLog(page, SCENE)).toBeHidden();
  expect(errors).toEqual([]);
}

/**
 * Watching a replay on a phone: the log opened during its villain phase is more than the phase's low dock, and leaves
 * the replay's controls in reach.
 */
export async function logClearOfReplay(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 412, height: 924 });
  await manualPhase(page, layout);
  await openApp(page, "screen=replay&commands=60&unlock=all", { landing: "Board" });
  await settle(page);
  const control = (key: string) =>
    page.evaluate(
      (id) =>
        (window as unknown as { __mcReplayDebug?: { rect(id: string): Rect | null } }).__mcReplayDebug?.rect(id) ??
        null,
      key,
    );
  const forward = centre(await waitFor(() => control("forward"), "the replay's controls"));
  for (let step = 0; step < 60 && !(await isSceneUp(page, SCENE)); step++) {
    await page.touchscreen.tap(forward.x, forward.y);
    await settle(page);
  }
  const dock = await shown(page, "panelRect");
  await openLog(page, true, SCENE);
  const box = (await tableLog(page, SCENE).boundingBox())!;
  expect(box.height).toBeGreaterThan(dock.height * 1.5);
  for (const key of ["back", "play", "forward", "exit"]) {
    const rect = (await control(key))!;
    const clear = rect.y >= box.y + box.height || rect.y + rect.height <= box.y;
    expect(clear, `${key} clear of the log`).toBe(true);
  }
  expect(errors).toEqual([]);
}
