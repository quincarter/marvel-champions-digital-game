import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, findText, pressAt, settle, waitFor } from "./helpers.js";
import { continueRect, villainDebugRect } from "./overlay-helpers.js";
import { answerChoiceSheet, installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { hook, openApp, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1343 (GarethMagi): cards going under Operation Zero Tolerance (Project Wideawake) slid away with an animation
 * easy to miss, until the players were one card from losing. A callout now says which card went, the card that loses
 * the game, how many are left, and warns one or two cards from the loss.
 *
 * Played through real commands: Black Panther in hero form, a Captive ally (32090) in play with 2 damage, and 2 cards
 * already facedown under the scheme. The turn ends, the ally defends Klaw's attack and is defeated, and the scheme's
 * Forced Response tucks it facedown: the third card of four. The ally was seen face up, so the callout names it and
 * its picture opens the hover popover, by its card id, though it now lies facedown; a click or a long press on it opens
 * Inspect on it.
 */
type Line = { readonly headline: string; readonly detail: string; readonly near: boolean };
type Hovers = {
  readonly hits: readonly { readonly id: string; readonly rect: Rect }[];
  readonly plain: readonly { readonly key: string; readonly cardId: string; readonly rect: Rect }[];
  readonly shown: string | null;
};

/** Closes Inspect: Escape on desktop, its CLOSE button on a phone's sheet. */
async function closeInspect(page: Page, phone: boolean): Promise<void> {
  if (!phone) return page.keyboard.press("Escape");
  await clickText(page, "CLOSE", { sceneKey: "InspectOverlay" });
}

async function defeatAllyUnderTheScheme(page: Page, settings: Record<string, unknown>): Promise<void> {
  await page.addInitScript((extra) => {
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "on", flipEncounterCards: false, ...extra }),
    );
  }, settings);
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async () => {
    const session = (await import("/src/session.ts")) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts")) as any;
    const { POOL_DEPS } = (await import("/src/content/pool.ts")) as any;
    const config = {
      scenarioId: "project-wideawake",
      difficulty: "standard",
      players: [{ starterDeckId: "core-black-panther-protection" }],
      seed: 3,
    };
    const { store } = session.appSession();
    await store.start(config);
    const answerFirst = async () => {
      for (let guard = 0; guard < 20 && store.state.legal?.actions.kind === "choice"; guard++) {
        const choice = store.state.legal.actions.choice;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
      }
    };
    await answerFirst(); // keep the opening hand
    const flip = store.state.legal?.actions.legal?.find((e: any) => e.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example); // to hero, so the villain attacks
    await answerFirst();
    const game = store.state.game;
    const me = game.players[0].playerId;
    const ids = Object.keys(game.instances);
    const ozt = ids.find((id) => game.instances[id].cardId === "32104");
    const ally = game.encounterSetAside.find((id: string) => game.instances[id].cardId === "32090");
    const under = game.players[0].deck.slice(0, 2);
    const staged = {
      ...game,
      encounterSetAside: game.encounterSetAside.filter((id: string) => id !== ally),
      players: game.players.map((seat: any) =>
        seat.playerId === me
          ? { ...seat, playArea: [...seat.playArea, ally], deck: seat.deck.filter((id: string) => !under.includes(id)) }
          : seat,
      ),
      instances: {
        ...game.instances,
        [ozt]: { ...game.instances[ozt], tucked: [...(game.instances[ozt].tucked ?? []), ...under] },
        [ally]: { ...game.instances[ally], faceup: true, controllerId: me, damage: 2 },
        ...Object.fromEntries(under.map((id: string) => [id, { ...game.instances[id], faceup: false }])),
      },
    };
    (window as any).__lossAlly = ally;
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    await session.appSession().store.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  });
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20_000);
  await settle(page);
  // End the turn and answer every prompt through the store: the ally defends, everything else takes its first options.
  await page.evaluate(async () => {
    const { store } = ((await import("/src/session.ts")) as any).appSession();
    const ally = (window as any).__lossAlly;
    const end = store.state.legal?.actions.legal?.find((e: any) => e.action.kind === "endTurn");
    await store.dispatch(end.example);
    for (let guard = 0; guard < 60 && store.state.legal?.actions.kind === "choice"; guard++) {
      const choice = store.state.legal.actions.choice;
      const defend = choice.prompt?.kind === "declareDefender" && choice.options.some((o: any) => o.optionId === ally);
      await store.resolveChoice(
        defend ? [ally] : choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId),
      );
    }
  });
  // Walk the villain phase recap off the table, so nothing covers it.
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const scenes = await activeScenes(page);
    if (!scenes.includes("VillainPhaseOverlay") && !scenes.includes("ChoiceOverlay")) break;
    let pressed = false;
    for (const name of ["startRect", "answerRect", "nextRect", "flipRect"]) {
      const rect = await villainDebugRect(page, name);
      if (rect) {
        await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
        pressed = true;
        break;
      }
    }
    const done = pressed ? null : await continueRect(page);
    if (done) await pressAt(page, done.x + done.width / 2, done.y + done.height / 2);
    else if (!pressed && scenes.includes("ChoiceOverlay")) await answerChoiceSheet(page);
    await page.waitForTimeout(200);
  }
  await settle(page, { quietMs: 600, maxMs: 6000 });
}

test("a defeated ally tucked under Operation Zero Tolerance draws a callout that names it and hovers it", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await defeatAllyUnderTheScheme(page, {});

  const lines = await hook<readonly Line[]>(page, "__mcBoardDebug", "lossCalloutLog");
  expect(lines).toHaveLength(1);
  expect(lines![0]!.headline).toMatch(/went under Operation Zero Tolerance$/);
  expect(lines![0]!.headline).not.toMatch(/facedown card/i);
  expect(lines![0]!.detail).toBe("3 of 4: the players lose at 4 · One more and you lose!");
  expect(lines![0]!.near).toBe(true);
  await waitFor(
    async () => (await findText(page, "One more and you lose!", "Board"))[0] ?? null,
    "the callout is drawn",
    10_000,
  );

  // The ally lies facedown now, so it is hovered by the card id its move named, not as a game card.
  const hovers = (await hook<Hovers>(page, "__mcBoardDebug", "lossCalloutHovers"))!;
  const ally = hovers.plain.find((entry) => entry.cardId === "32090");
  expect(ally, "the defeated ally's picture is hoverable").toBeDefined();
  if (!phone) {
    const { rect } = ally!;
    const at = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    await page.mouse.move(at.x - 4, at.y - 4);
    await page.mouse.move(at.x, at.y, { steps: 4 });
    // The popover's key is the slot's, prefixed as a card-id hover (`hoverKeyOfCardId`).
    await waitFor(
      async () =>
        (await hook<Hovers>(page, "__mcBoardDebug", "lossCalloutHovers"))?.shown?.endsWith(ally!.key) ? true : null,
      "the popover on the defeated ally",
      10_000,
    );
  }
  const name = `loss-callout-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  if (!phone) await page.mouse.move(5, 5);

  // A click (a tap on a phone) on the ally's picture opens Inspect on it, and so does a long press.
  const inspectOpen = async (): Promise<boolean> =>
    (await activeScenes(page)).includes("InspectOverlay") &&
    (await findText(page, "Boom Boom", "InspectOverlay")).length +
      (await findText(page, "BOOM BOOM", "InspectOverlay")).length >
      0;
  const center = { x: ally!.rect.x + ally!.rect.width / 2, y: ally!.rect.y + ally!.rect.height / 2 };
  if (phone) await page.touchscreen.tap(center.x, center.y);
  else await pressAt(page, center.x, center.y);
  await waitFor(async () => ((await inspectOpen()) ? true : null), "a click opens Inspect on the ally", 10_000);
  await settle(page, { quietMs: 400, maxMs: 4000 });
  const inspectShot = `loss-callout-inspect-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(inspectShot) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${inspectShot}` });
  await closeInspect(page, phone);
  await waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true),
    "Inspect closes",
    10_000,
  );
  await waitFor(async () => (await findText(page, "One more and you lose!", "Board"))[0] ?? null, "back", 10_000);
  // Let the strip's redraw on the table's return land first: a press that goes down in the frame its zones are
  // rebuilt in is judged by the tap router, which never arms a hold.
  await settle(page, { quietMs: 600, maxMs: 4000 });
  if (phone) {
    // A finger held still on the picture, over CDP (the touchscreen API only taps).
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...center, id: 1 }] });
    await page.waitForTimeout(900);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
  }
  await waitFor(async () => ((await inspectOpen()) ? true : null), "a long press opens Inspect on the ally", 10_000);
  await closeInspect(page, phone);
  await waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true),
    "Inspect closes again",
    10_000,
  );
  if (!phone) await page.mouse.move(5, 5);

  // A tap closes it.
  await clickText(page, "One more and you lose!", { sceneKey: "Board" });
  await waitFor(
    async () => ((await findText(page, "One more and you lose!", "Board")).length === 0 ? true : null),
    "the callout closes on a tap",
    10_000,
  );
  expect(errors).toEqual([]);
});

test("with loss callouts off in Settings, the same defeat draws no callout", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await defeatAllyUnderTheScheme(page, { lossCallouts: false });
  // The ally did go under the scheme: the scheme's strip counts it.
  const count = await page.evaluate(async () => {
    const { store } = ((await import("/src/session.ts")) as any).appSession();
    const game = store.state.game;
    const ozt = Object.keys(game.instances).find((id) => game.instances[id].cardId === "32104")!;
    return game.instances[ozt].tucked.length;
  });
  expect(count).toBe(3);
  expect(await hook<readonly Line[]>(page, "__mcBoardDebug", "lossCalloutLog")).toEqual([]);
  expect(await findText(page, "One more and you lose!", "Board")).toEqual([]);
  expect(errors).toEqual([]);
});

test("turning loss callouts off in Settings removes one on screen, and it does not come back", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await defeatAllyUnderTheScheme(page, {});
  const shown = async () => (await findText(page, "One more and you lose!", "Board")).length > 0;
  await waitFor(async () => ((await shown()) ? true : null), "the callout is drawn", 10_000);
  const setCallouts = (on: boolean) =>
    page.evaluate(async (value) => {
      const session = ((await import("/src/session.ts")) as any).appSession();
      session.settings = { ...session.settings, lossCallouts: value };
    }, on);
  // Coming back from Settings redraws the table; a resize does the same here.
  const redraw = async () => {
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: size.width - 1, height: size.height });
    await page.setViewportSize(size);
    await settle(page, { quietMs: 400, maxMs: 4000 });
  };
  await setCallouts(false);
  await redraw();
  expect(await shown(), "gone once the setting is off").toBe(false);
  await setCallouts(true);
  await redraw();
  expect(await shown(), "not back when the setting is on again").toBe(false);
  expect(errors).toEqual([]);
});
