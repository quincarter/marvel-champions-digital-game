import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickFocus, pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { answerChoiceSheet, trackErrors, installWave6Helpers } from "./wave6-helpers-a.js";
import { declineMulligans, hook, openApp, startGame, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1340: the card names a game log line prints are links. On desktop the mouse over one opens the card hover
 * popover, and a click or a right-click opens the card in Inspect; on a phone a tap opens Inspect, and the end of a
 * swipe through the log never does.
 */

const tickerRect = (page: Page): Promise<Rect | null> => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
const logOpen = (page: Page): Promise<boolean | null> => hook<boolean>(page, "__mcBoardDebug", "logOpen");
const hoverShown = (page: Page): Promise<string | null> => hook<string | null>(page, "__mcBoardDebug", "hoverShown");

const dispatch = (page: Page, command: unknown): Promise<unknown> =>
  page.evaluate(async (c) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { dispatch: (c: unknown) => Promise<boolean> } };
    };
    return appSession().store.dispatch(c);
  }, command);

/** Spider-Man's basic attack on Rhino: lines that name both cards. */
const attackVillain = (page: Page): Promise<unknown> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: { game: { players: { identity: { instanceId: string } }[]; villains: { instanceId: string }[] } };
          dispatch: (c: unknown) => Promise<boolean>;
        };
      };
    };
    const { store } = appSession();
    const game = store.state.game;
    return store.dispatch({
      type: "basicAttack",
      playerId: "p1",
      attackerInstanceId: game.players[0]!.identity.instanceId,
      targetInstanceId: game.villains[0]!.instanceId,
    });
  });

const villainLogView = (page: Page): Promise<boolean> =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcVillainPhaseDebug?: { logView?: () => boolean } }
      ).__mcVillainPhaseDebug?.logView?.() ?? false,
  );

/** Which of a log's card names is marked for the controller, by its place among them (-1: none). */
const cuedIndex = (page: Page, scene: "Board" | "VillainPhaseOverlay"): Promise<number> =>
  page
    .locator(`#mc-ui [data-scene=${scene}] mc-game-log .text .card`)
    .evaluateAll((all) => all.findIndex((link) => link.hasAttribute("data-cued")));

const links = (page: Page) => page.locator("#mc-ui [data-scene=Board] mc-game-log .text .card");

async function openLog(page: Page, phone: boolean): Promise<void> {
  const ticker = await waitFor(() => tickerRect(page), "the log's line in the title bar", 15_000);
  await settle(page);
  const x = ticker.x + ticker.width / 2;
  const y = ticker.y + ticker.height / 2;
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
  await settle(page);
  expect(await logOpen(page), "the log is open").toBe(true);
}

async function startAndOpen(page: Page, phone: boolean): Promise<string[]> {
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 3 });
  await declineMulligans(page);
  // Lines that name cards: Spider-Man attacks Rhino.
  await dispatch(page, { type: "changeForm", playerId: "p1" });
  await settle(page);
  await attackVillain(page);
  await settle(page);
  await openLog(page, phone);
  await expect(links(page).first(), "the log links at least one card name").toBeVisible();
  return errors;
}

test("issue #1340: a card name in the log is a link to the card", async ({ page }, info) => {
  test.setTimeout(150_000);
  const phone = info.project.name === "phone";
  const errors = await startAndOpen(page, phone);

  // The newest line's first name: a name that wraps onto two lines has no point at the middle of its box.
  const link = links(page).filter({ hasText: "Rhino" }).last();
  await link.scrollIntoViewIfNeeded();
  await settle(page);
  const name = (await link.textContent())?.trim() ?? "";
  expect(name.length, "the link shows the card's name").toBeGreaterThan(0);
  expect(await link.evaluate((el) => getComputedStyle(el).cursor)).toBe("pointer");
  const box = (await link.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  if (!phone) {
    await page.mouse.move(x, y);
    await waitFor(() => hoverShown(page), "the card hover popover over the link", 10_000);
    if (SHOT) await page.screenshot({ path: `${SHOT}/log-card-hover-${info.project.name}.png` });
    await page.mouse.move(5, 5);
    await settle(page);

    await page.mouse.click(x, y, { button: "right" });
    await settle(page);
    expect(await activeScenes(page), "a right-click opens Inspect").toContain("InspectOverlay");
    await page.keyboard.press("Escape");
    await settle(page);
    expect(await activeScenes(page)).not.toContain("InspectOverlay");

    await pressAt(page, x, y);
  } else {
    await page.touchscreen.tap(x, y);
  }
  await settle(page);
  expect(await activeScenes(page), "a click or tap opens Inspect").toContain("InspectOverlay");
  if (SHOT) await page.screenshot({ path: `${SHOT}/log-card-inspect-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("issue #1340: the keyboard and the controller reach the log's card names", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "keys");
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 3 });
  await declineMulligans(page);
  await dispatch(page, { type: "changeForm", playerId: "p1" });
  await settle(page);
  await attackVillain(page);
  await settle(page);

  // The log's key opens it with the controller's focus on it: the newest name in view is marked.
  await page.keyboard.press("Shift+B");
  await settle(page);
  expect(await logOpen(page)).toBe(true);
  const cued = page.locator("#mc-ui [data-scene=Board] mc-game-log .text .card[data-cued]");
  await expect(cued, "one card name is marked").toHaveCount(1);
  // The Inspect key opens it.
  await page.keyboard.press("e");
  await expect.poll(() => activeScenes(page), { message: "Inspect opens the marked name" }).toContain("InspectOverlay");
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await activeScenes(page)).not.toContain("InspectOverlay");

  // Left steps the mark to the name before; Right steps back.
  const newest = await cuedIndex(page, "Board");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => cuedIndex(page, "Board"), { message: "Left marks the name before" }).toBe(newest - 1);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => cuedIndex(page, "Board"), { message: "Right marks the next one" }).toBe(newest);

  // Activate (Enter) opens it too while no "newer" chip is showing.
  await page.keyboard.press("Enter");
  await settle(page);
  expect(await activeScenes(page), "Activate opens the marked name").toContain("InspectOverlay");
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await activeScenes(page)).not.toContain("InspectOverlay");

  // A name is a control: focused (Tab, a screen reader), Enter presses it.
  const link = links(page).filter({ hasText: "Rhino" }).last();
  expect(await link.getAttribute("role")).toBe("button");
  await link.focus();
  await page.keyboard.press("Enter");
  await settle(page);
  expect(await activeScenes(page), "Enter on a focused name opens Inspect").toContain("InspectOverlay");
  expect(errors).toEqual([]);
});

test("issue #1340: the villain phase's log takes the controller to its card names", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "keys");
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await installWave6Helpers(page);
  await openApp(page);
  // In alter ego form (no Spider-Sense held open under the phase's START gate), seed 7: play Interrogation Room, paid
  // for with Webbed Up, for a line that names a card.
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
  await declineMulligans(page);
  const played = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game: {
              players: { hand: string[] }[];
              instances: Record<string, { cardId: string }>;
              cardPool: Record<string, { name: string }>;
            };
          };
          dispatch: (c: unknown) => Promise<boolean>;
        };
      };
    };
    const { store } = appSession();
    const game = store.state.game;
    const named = (name: string) =>
      game.players[0]!.hand.find((id) => game.cardPool[game.instances[id]!.cardId]?.name === name)!;
    return store.dispatch({
      type: "playCard",
      playerId: "p1",
      cardInstanceId: named("Interrogation Room"),
      payment: [{ fromHand: named("Webbed Up") }],
      attachToInstanceId: null,
    });
  });
  expect(played, "Interrogation Room is played").toBe(true);
  await settle(page);
  await clickFocus(page, "basic:endTurn");
  await waitFor(
    async () => {
      const scenes = await activeScenes(page);
      // The end of turn's optional discard.
      if (scenes.includes("ChoiceOverlay") && !(await villainDebugRect(page, "startRect"))) {
        await answerChoiceSheet(page);
        return null;
      }
      if (scenes.includes("EndTurnConfirmOverlay")) {
        const rect = await hook<Rect>(page, "__mcEndTurnConfirmDebug", "endRect");
        if (rect) await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
        return null;
      }
      return villainDebugRect(page, "startRect");
    },
    "the villain phase",
    30_000,
  );
  expect(await activeScenes(page), "no choice waits under the phase").not.toContain("ChoiceOverlay");

  // The phase's log has only its Back for a stop: the newest name in view is marked, and the Inspect key opens it.
  await page.keyboard.press("Shift+B");
  await expect.poll(() => villainLogView(page), { message: "the log opens in the phase" }).toBe(true);
  const cued = page.locator("#mc-ui [data-scene=VillainPhaseOverlay] mc-game-log .text .card[data-cued]");
  await expect(cued, "one card name is marked").toHaveCount(1);
  // Left steps the mark to an earlier name when there is one.
  const newest = await cuedIndex(page, "VillainPhaseOverlay");
  if (newest > 0) {
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(() => cuedIndex(page, "VillainPhaseOverlay"), { message: "Left marks the name before" })
      .toBe(newest - 1);
  }
  await page.keyboard.press("e");
  await expect.poll(() => activeScenes(page), { message: "Inspect opens the marked name" }).toContain("InspectOverlay");
  expect(errors).toEqual([]);
});

test("issue #1340: the end of a swipe through the log never opens a card", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a touch swipe");
  test.setTimeout(150_000);
  const errors = await startAndOpen(page, true);
  const link = links(page).first();
  await link.scrollIntoViewIfNeeded();
  await settle(page);
  const box = (await link.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  // A real touch drag that starts below the link and lifts on it, over CDP (the log scrolls under the finger).
  const cdp = await page.context().newCDPSession(page);
  const point = (py: number) => [{ x, y: py, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(y + 120) });
  for (let step = 1; step <= 8; step++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(y + 120 - step * 15) });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
  expect(await activeScenes(page), "the lift opened nothing").not.toContain("InspectOverlay");
  expect(errors).toEqual([]);
});
