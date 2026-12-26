import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickText,
  installPageHelpers,
  rectsOverlap,
  settle,
  trackPageErrors,
  waitFor,
} from "./helpers.js";

/**
 * The mission card (#1681): as a campaign battle opens it tells the mission's rules under the battle's first line, beside
 * the table or in a phone's tab area, never over a card. It opens the Mission guide and comes back as it was, closes for
 * the rest of the game, and a rule note under a later story line opens the guide on the mission's rules in full.
 * `?screen=campaign-battle&stop=fresh` is Ebony Maw at the start of The Mad Titan's Shadow.
 */

type Rect = { x: number; y: number; width: number; height: number };
type Debug = {
  missionCard(): { rect: Rect; stops: [string, Rect][] } | null;
  story(): { id: string; opened: boolean; rects: Rect[]; guide: Rect | null } | null;
  hitRect(id: string): Rect | null;
  activeTab(): string;
};

const debug = <T>(page: Page, read: string): Promise<T> =>
  page.evaluate((source) => {
    const board = (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug;
    return board ? new Function("board", `return ${source}`)(board) : null;
  }, read) as Promise<T>;
const card = (page: Page) => debug<ReturnType<Debug["missionCard"]>>(page, "board.missionCard()");
const story = (page: Page) => debug<ReturnType<Debug["story"]>>(page, "board.story()");
const element = (page: Page) => page.locator("mc-mission-card");
const reader = (page: Page) => page.locator("mc-reader-page");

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

/** One real command: flip to hero, else thwart Secure the Landing Pad (21180a), else end the turn. */
const play = async (page: Page): Promise<void> => {
  await settleChoices(page);
  await withStore(
    page,
    `const { game, legal } = store.state; const actions = legal.actions.kind === "turn" ? legal.actions.legal : [];
     const me = game.players.find((p) => p.playerId === store.state.perspectiveId);
     const side = Object.values(game.instances).find((i) => i.cardId === "21180a")?.instanceId;
     const thwart = actions.find((a) => a.action.kind === "basicThwart");
     const flip = actions.find((a) => a.action.kind === "changeForm");
     await store.dispatch(flip && me.identity.form !== "hero" ? flip.example
       : thwart && side ? { ...thwart.example, schemeInstanceId: side }
       : actions.find((a) => a.action.kind === "endTurn").example);
     if (store.state.error) throw new Error(JSON.stringify(store.state.error));`,
  );
  await settleChoices(page);
};

async function openBattle(page: Page, missionCard: boolean): Promise<void> {
  await installPageHelpers(page);
  await page.addInitScript((on) => {
    window.localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
    window.localStorage.setItem(
      "mc-settings",
      JSON.stringify({
        version: 1,
        missionCard: on,
        battleBanter: false,
        villainAutoAdvance: "on",
        flipEncounterCards: false,
        holdEncounterCards: false,
      }),
    );
  }, missionCard);
  await page.goto("/?screen=campaign-battle&stop=fresh");
  await page.waitForFunction(() => !!(window as unknown as { __mcBoardDebug?: unknown }).__mcBoardDebug, undefined, {
    timeout: 60_000,
  });
  await settleChoices(page);
}

test("the card tells the mission's rules clear of every card, opens the guide, and closes for good", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openBattle(page, true);

  // A log opened while the battle is still opening gives it the place.
  await page.evaluate(() => {
    const game = (window as unknown as { __mcGame: { scene: { getScene(key: string): { toggleLog(): void } } } })
      .__mcGame;
    game.scene.getScene("Board").toggleLog();
  });
  const up = await waitFor(() => card(page), "the mission card", 60_000);
  await expect(element(page)).toContainText("What's different in this mission");
  // The battle's first line is on the card, so no bubble says it as well.
  await expect(element(page)).toContainText("Cosmo's pinned down");
  expect(await story(page)).toBeNull();
  const covered = await withStore<string[]>(page, `return Object.keys(store.state.game.instances);`).then((ids) =>
    Promise.all(ids.map((id) => debug<Rect | null>(page, `board.hitRect(${JSON.stringify(id)})`))),
  );
  const cards = covered.filter((rect) => rect !== null);
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.filter((rect) => rectsOverlap(rect, up.rect))).toEqual([]);

  if (phone) {
    // A swipe that lifts on a button presses nothing.
    const close = up.stops.find(([key]) => key === "close")![1];
    const x = close.x + close.width / 2;
    const y = close.y + close.height / 2;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y - 150, id: 1 }] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - 150 + i * 15, id: 1 }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await settle(page);
    expect(await card(page)).not.toBeNull();
  }
  await expect(element(page)).toContainText("a Spell that loses its last one goes off");

  const guide = element(page).getByRole("button", { name: "In the guide" });
  await (phone ? guide.tap() : guide.click());
  await expect(reader(page)).toBeVisible();
  await expect(reader(page)).toContainText("Cosmo needs a hand");
  // On a phone the first press goes back to the guide's contents.
  await waitFor(async () => {
    if (!(await activeScenes(page)).includes("MissionGuideOverlay")) return true;
    await page.keyboard.press("Escape");
    return null;
  }, "the guide closes");
  expect(await card(page), "the card is as it was").not.toBeNull();

  // Leaving the battle and coming back to it is no command.
  await page.evaluate(() => {
    const game = (
      window as unknown as { __mcGame: { scene: { getScene(key: string): { scene: { restart(): void } } } } }
    ).__mcGame;
    game.scene.getScene("Board").scene.restart();
  });
  await settle(page);
  await waitFor(() => card(page), "the card is still up on coming back");

  // To hero form. In a phone's tab area the first command puts the table back; beside the table the card stays.
  await play(page);
  await settle(page);
  if (phone) expect(await card(page)).toBeNull();
  else {
    // The "Choose a target" sheet takes the whole table, its Cancel included.
    await clickText(page, "THWART");
    await expect(element(page)).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(element(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await waitFor(async () => (await card(page)) === null, "Escape closes the card");
  }
  await settle(page);
  expect(await card(page), "it does not come back").toBeNull();
  expect(errors).toEqual([]);
});

test("a rule note opens the guide on the mission's rules in full", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openBattle(page, false);
  const line = await waitFor(() => story(page), "the opening line", 60_000);
  expect(line.id).toBe("maw-opening");
  expect(await card(page), "no card with the setting off").toBeNull();
  const press = async (rect: Rect): Promise<void> => {
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    await (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  };
  if (phone) await press(line.rects[0]!);
  const guide = await waitFor(async () => (await story(page))?.guide ?? null, "the rule note");
  await press(guide);
  await expect(reader(page)).toBeVisible();
  // The note itself, then the mission's points.
  await expect(reader(page)).toContainText("Defeat Secure the Landing Pad and Cosmo joins you.");
  await expect(reader(page)).toContainText("Cosmo needs a hand");
  await expect(reader(page)).toContainText("Defeat it and Cosmo joins the first player");
  expect(errors).toEqual([]);
});
