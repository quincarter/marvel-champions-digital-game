import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";
import { findVisibleText, hook, inspectAt, openApp, type Rect } from "./wave6-helpers-b.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";

/**
 * The Collector's museum (#1682) in The Galaxy's Most Wanted. Infiltrate the Museum: an ally defeated by its own
 * thwart goes into The Collection, where the loss warning's picture gets a glass case and a museum label, and the pile
 * opens as a gallery. Escape the Museum: the alarm's still red light (reduced motion, the suite's default) under a
 * table that takes presses as before.
 */

type Museum = { light: { key: string; alpha: number } | null; sounding: boolean; returning: Rect | null };

/** The museum's own part of the table's sceneries, by name. */
const museumScenery = async (page: Page): Promise<Museum> =>
  (await hook<{ museum: Museum }>(page, "__mcBoardDebug", "scenery"))!.museum;

/** Runs `body` with the app's session store. */
const withStore = <T>(page: Page, body: string): Promise<T> =>
  page.evaluate(async (source) => {
    const { appSession } = await import("/src/session.ts");
    return await new Function("app", `return (async () => {const store = app.store; ${source}})()`)(appSession());
  }, body) as Promise<T>;

const ANSWER_ALL = `for (let i = 0; i < 20; i++) { const l = store.state.legal?.actions; if (l?.kind !== "choice") break;
  await store.resolveChoice(l.choice.options.slice(0, l.choice.minSelections).map((o) => o.optionId)); }`;

async function openBattle(page: Page, stop: "afterIssue1" | "afterIssue2"): Promise<void> {
  await installWave6Helpers(page);
  await openApp(page, `screen=campaign-battle&campaign=gmw&stop=${stop}`, { landing: "Board" });
  await withStore(page, ANSWER_ALL);
  // Groot and Rocket Raccoon's Team-Up splash comes up a moment after setup: pressed away, then the table is clear.
  let clearSince = Date.now();
  await waitFor(
    async () => {
      const scenes = await activeScenes(page);
      if (scenes.some((key) => /TeamUp|Choice/.test(key))) {
        if (scenes.includes("TeamUpSplashOverlay")) await page.keyboard.press("Escape");
        clearSince = Date.now();
        return null;
      }
      return Date.now() - clearSince > 2500 ? true : null;
    },
    "the table is clear",
    30_000,
  );
  await settle(page, { quietMs: 600, maxMs: 8000 });
}

const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

/** A finger held still on a card, over CDP (the touchscreen API only taps). */
async function hold(page: Page, at: { x: number; y: number }): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...at, id: 1 }] });
  await page.waitForTimeout(900);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

async function press(page: Page, phone: boolean, rect: Rect): Promise<void> {
  const { x, y } = centre(rect);
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
}

async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= 10; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

/** The Grand Collection's Hero Action: flips to the hero, exhausts them and takes a card back. */
const RETRIEVE = `const legal = () => store.state.legal?.actions.kind === "turn" ? store.state.legal.actions.legal : [];
  const flip = legal().find((e) => e.action.kind === "changeForm"); if (flip) await store.dispatch(flip.example);
  const use = legal().find((e) => e.action.kind === "useAbility" && e.action.abilityId.startsWith("16073b"));
  await store.dispatch(use.example);
  for (let i = 0; i < 8 && store.state.legal?.actions.kind === "choice"; i++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, Math.max(1, choice.minSelections)).map((o) => o.optionId));
  }`;

/** Gives the first hero an ally from their deck with 1 hit point left, and thwarts with it: one real command. */
const loseAnAlly = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const session = (await import("/src/session.ts")) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts")) as any;
    const { POOL_DEPS } = (await import("/src/content/pool.ts")) as any;
    const { store } = session.appSession();
    const config = store.state.config;
    const game = store.state.game;
    const seat = game.players[0];
    const ally = seat.deck.find((id: string) => {
      const card = game.cardPool[game.instances[id].cardId];
      return card.type === "ally" && card.thw !== null && card.hp > 0 && card.consequentialDamage.thwart > 0;
    });
    const card = game.cardPool[game.instances[ally].cardId];
    const staged = {
      ...game,
      players: game.players.map((other: any) =>
        other.playerId === seat.playerId
          ? { ...other, deck: other.deck.filter((id: string) => id !== ally), playArea: [...other.playArea, ally] }
          : other,
      ),
      instances: {
        ...game.instances,
        [ally]: { ...game.instances[ally], faceup: true, controllerId: seat.playerId, damage: card.hp - 1 },
      },
    };
    // The dev host comes with a store of its own.
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    const next = session.appSession().store;
    await next.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
    scenes.start("Board");
    await new Promise((done) => setTimeout(done, 1500));
    const thwart = next.state.legal.actions.legal.find(
      (entry: any) => /thwart/i.test(entry.action.kind) && JSON.stringify(entry.action).includes(`"${ally}"`),
    );
    await next.dispatch(thwart.example);
    for (let i = 0; i < 10 && next.state.legal?.actions.kind === "choice"; i++) {
      const { choice } = next.state.legal.actions;
      await next.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
    }
    return card.name as string;
  });

const shown = async (page: Page, words: string, scene: string): Promise<boolean> =>
  (await findVisibleText(page, words, scene)).length > 0;

/** Where words on the table stand, as a rect to press. */
const at = async (page: Page, words: string): Promise<Rect> => {
  const match = (await findVisibleText(page, words, "Board"))[0]!;
  return { x: match.x, y: match.y, width: 0, height: 0 };
};

test("a captured card goes on display, and the pile opens as a gallery a swipe presses nothing on", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openBattle(page, "afterIssue1");
  const name = await loseAnAlly(page);
  await waitFor(
    async () => ((await shown(page, "went into The Collection", "Board")) ? true : null),
    "warning",
    20_000,
  );
  // The warning says what it did; the card is on display beside its label.
  expect(await shown(page, "the players lose at", "Board")).toBe(true);
  expect(await shown(page, "Exhibit No. 3", "Board")).toBe(true);
  expect(await shown(page, "On loan from", "Board")).toBe(true);
  expect(await shown(page, name, "Board")).toBe(true);
  await page.screenshot({ path: info.outputPath("museum-case.png") });

  // A tap on the warning puts it away, as ever.
  await press(page, phone, await at(page, "went into The Collection"));
  await waitFor(async () => ((await shown(page, "went into The Collection", "Board")) ? null : true), "gone", 10_000);
  await settle(page, { quietMs: 600, maxMs: 5000 });
  if (phone) {
    // A phone keeps the scheme on its Threat tab; the scheme's own count strip opens the same view as the pile.
    await press(page, phone, await at(page, "THREAT"));
    await settle(page, { quietMs: 600, maxMs: 5000 });
    await press(page, phone, await at(page, "3/10"));
  } else {
    const pile = (await hook<Rect>(page, "__mcBoardDebug", "focusRect", "scenarioArea:The Collection"))!;
    await press(page, phone, pile);
  }
  await waitFor(async () => ((await activeScenes(page)).includes("PileViewOverlay") ? true : null), "gallery", 10_000);
  await settle(page, { quietMs: 500, maxMs: 5000 });
  expect(await shown(page, "3 of 10 cards on display. At 10, the players lose.", "PileViewOverlay")).toBe(true);
  for (const words of ["Exhibit No. 1", "Exhibit No. 2", "Exhibit No. 3", "On loan from", name])
    expect(await shown(page, words, "PileViewOverlay"), words).toBe(true);
  await page.screenshot({ path: info.outputPath("museum-gallery.png") });

  const close = (await hook<Rect>(page, "__mcPileViewDebug", "close"))!;
  if (phone) {
    // A swipe that starts on the cards and lifts over Close, and one that lifts on a card, press nothing.
    const cards = (await hook<{ rect: Rect }[]>(page, "__mcPileViewDebug", "cards"))!;
    await swipe(page, centre(cards[0]!.rect), centre(close));
    await swipe(page, centre(cards.at(-1)!.rect), centre(cards[0]!.rect));
    await page.waitForTimeout(600);
    const scenes = await activeScenes(page);
    expect(scenes).toContain("PileViewOverlay");
    expect(scenes).not.toContain("InspectOverlay");
  }
  await press(page, phone, close);
  await waitFor(async () => ((await activeScenes(page)).includes("PileViewOverlay") ? null : true), "closed", 10_000);

  // A card comes back out: its case opens on bare ground, covering no card on the table.
  await settle(page, { quietMs: 600, maxMs: 5000 });
  await withStore(page, RETRIEVE);
  const returning = await waitFor(async () => (await museumScenery(page)).returning, "the returning card", 10_000);
  const state = await withStore<string[]>(
    page,
    `const game = store.state.game; return [game.villain?.instanceId ?? game.villains?.[0]?.instanceId,
      game.mainScheme.instanceId, game.players[0].identity.instanceId].filter(Boolean);`,
  );
  for (const id of state) {
    const card = await hook<Rect | null>(page, "__mcBoardDebug", "hitRect", id);
    if (!card) continue;
    const covers =
      returning.x < card.x + card.width &&
      card.x < returning.x + returning.width &&
      returning.y < card.y + card.height &&
      card.y < returning.y + returning.height;
    expect(covers, id).toBe(false);
  }
  await page.screenshot({ path: info.outputPath("museum-return.png") });
  await waitFor(async () => ((await museumScenery(page)).returning ? null : true), "it goes", 10_000);
  expect(errors).toEqual([]);
});

test("Escape the Museum's alarm is a still light that takes no press", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openBattle(page, "afterIssue2");
  const before = await museumScenery(page);
  expect(before.sounding).toBe(false);
  expect(before.light?.key).toBe("museum-light-alarm");
  await page.waitForTimeout(1500);
  expect((await museumScenery(page)).light).toEqual(before.light);
  expect(await shown(page, "ALARM", "Board")).toBe(false);
  await page.screenshot({ path: info.outputPath("museum-alarm.png") });

  // The hero's card stands at the table's left edge, in the light.
  const hero = await withStore<string>(page, `return store.state.game.players[0].identity.instanceId;`);
  const rect = (await hook<Rect>(page, "__mcBoardDebug", "hitRect", hero))!;
  // Its picture is the left of the panel.
  const art = { ...rect, width: rect.width / 2 };
  // Low on the picture, clear of the Team-Up ring in its corner.
  if (phone) await hold(page, { x: rect.x + 40, y: rect.y + rect.height * 0.75 });
  else await inspectAt(page, art, "right");
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "Inspect", 10_000);
  expect(errors).toEqual([]);
});

test.describe("with motion on", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the alarm opens once on the Board, then holds still at the stage's light", async ({ page }) => {
    test.setTimeout(240_000);
    const errors = trackPageErrors(page);
    await installWave6Helpers(page);
    await openApp(page, "screen=campaign-battle&campaign=gmw&stop=afterIssue2", { landing: "Board" });
    await withStore(page, ANSWER_ALL);
    const museum = () => museumScenery(page);
    // The opening waits for the Team-Up splash to go, so the lettering is caught while it plays.
    await waitFor(
      async () => {
        if ((await activeScenes(page)).includes("TeamUpSplashOverlay")) await page.keyboard.press("Escape");
        return (await shown(page, "ALARM", "Board")) ? true : null;
      },
      "the alarm's lettering",
      30_000,
    );
    expect((await museum())!.sounding).toBe(true);
    await waitFor(async () => ((await museum())!.sounding ? null : true), "the opening ends", 15_000);
    await settle(page, { quietMs: 600, maxMs: 8000 });
    const after = (await museum())!;
    expect(after.light).toEqual({ key: "museum-light-alarm", alpha: 0.45 });
    expect(await shown(page, "ALARM", "Board")).toBe(false);
    await page.waitForTimeout(1000);
    expect((await museum())!.light).toEqual(after.light);
    expect(errors).toEqual([]);
  });
});
