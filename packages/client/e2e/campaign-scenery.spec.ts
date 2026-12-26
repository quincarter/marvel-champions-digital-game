import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";
import { continueRect } from "./overlay-helpers.js";
import { hook, openApp, type Rect } from "./wave6-helpers-b.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { waitForBoardText } from "./x-men-helpers.js";

/**
 * The signature moments (#1682), with the suite's reduced motion: Mojo Mania's title card comes up, ends and leaves its
 * show's tint; The Rise of Red Skull's cell door opens for each captive a real thwart frees, covers no control, and
 * goes; the Gauntlet's sockets and Shadowland's black flower stand clear of every control, the review handle included,
 * and come back to their place after a scroll (desktop) or a tab change (phone).
 */

type TitleCard = { tint: string | null; playing: number | null; card: Rect | null; title: string | null };
type CellDoor = { door: Rect | null; face: boolean; waiting: number };

/** One scenery's own part of the table's, by name. */
const scenery = async <T>(page: Page, name: "titleCard" | "cellDoor"): Promise<T | null> =>
  (await hook<Record<string, T>>(page, "__mcBoardDebug", "scenery"))?.[name] ?? null;

/** Runs `body` with the app's session store. */
const withStore = <T>(page: Page, body: string): Promise<T> =>
  page.evaluate(async (source) => {
    const { appSession } = await import("/src/session.ts");
    return await new Function("app", `return (async () => {const store = app.store; ${source}})()`)(appSession());
  }, body) as Promise<T>;

/**
 * Answers every open question with its first legal options. The store refuses an answer while the last one still
 * resolves.
 */
const ANSWER_ALL = `for (const end = Date.now() + 30000; Date.now() < end; ) {
    const legal = store.state.legal?.actions;
    if (store.state.game && legal && !store.state.inFlight) {
      if (legal.kind !== "choice") break;
      const { options, minSelections } = legal.choice;
      if (await store.resolveChoice(options.slice(0, minSelections).map((o) => o.optionId))) continue;
    }
    await new Promise((done) => setTimeout(done, 50));
  }`;

async function openBattle(page: Page, campaign: string, stop: string): Promise<void> {
  await installWave6Helpers(page);
  await openApp(page, `screen=campaign-battle&campaign=${campaign}&stop=${stop}`, { landing: "Board" });
  await withStore(page, ANSWER_ALL);
}

/** Presses away what stands over the table: a Team-Up splash, or the mission card. */
async function clearTheTable(page: Page): Promise<void> {
  const splash = (await activeScenes(page)).includes("TeamUpSplashOverlay");
  if (splash || (await hook(page, "__mcBoardDebug", "missionCard"))) await page.keyboard.press("Escape");
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Hydra Prison down to its last threat, then the first hero's basic thwart: the thwart is what frees the captives. */
const CLEAR_THE_PRISON = `const game = () => store.state.game;
  const seat = () => game().players.find((p) => p.playerId === game().firstPlayerId);
  const { playerId } = seat();
  await store.dispatch({ type: "changeForm", playerId });
  if (seat().identity.form !== "hero") throw new Error("the change of form was refused");
  const prison = Object.values(game().instances).find((i) => i.cardId === "04122" && i.tucked.length > 0);
  await store.dispatch({ type: "adjust", playerId,
    adjustment: { kind: "threat", instanceId: prison.instanceId, amount: 1 - prison.threat } });
  await store.dispatch({ type: "basicThwart", playerId,
    thwarterInstanceId: seat().identity.instanceId, schemeInstanceId: prison.instanceId });
  ${ANSWER_ALL}
  return prison.tucked.length;`;

test("a new show's title card comes up, ends and leaves its tint", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackPageErrors(page);
  await openBattle(page, "mojo", "afterIssue1");
  const shown = await waitFor(
    async () => {
      if ((await activeScenes(page)).includes("TeamUpSplashOverlay")) await page.keyboard.press("Escape");
      const card = await scenery<TitleCard>(page, "titleCard");
      return card?.card ? card : null;
    },
    "the title card",
    30_000,
  );
  expect(shown.title).toBe("Mojo Runner");
  await page.screenshot({ path: info.outputPath("title-card.png") });
  await waitFor(
    async () => {
      if ((await activeScenes(page)).includes("TeamUpSplashOverlay")) await page.keyboard.press("Escape");
      return (await scenery<TitleCard>(page, "titleCard"))?.playing === null ? true : null;
    },
    "the card ends",
    20_000,
  );
  await settle(page, { quietMs: 600, maxMs: 8000 });
  const after = (await scenery<TitleCard>(page, "titleCard"))!;
  expect(after.card).toBeNull();
  expect(after.tint).toBe("sciFi");
  expect(errors).toEqual([]);
});

test("a freed captive's cell door opens, covers no control, and goes", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackPageErrors(page);
  await openBattle(page, "trors", "afterIssue3");
  await clearTheTable(page);
  await settle(page, { quietMs: 600, maxMs: 8000 });
  const captives = await withStore<number>(page, CLEAR_THE_PRISON);
  expect(captives).toBeGreaterThan(0);
  const open = await waitFor(
    async () => {
      await clearTheTable(page);
      const state = await scenery<CellDoor>(page, "cellDoor");
      return state?.door ? state : null;
    },
    "the door",
    20_000,
  );
  expect(open.face).toBe(true);
  // The first door may already be the second one by the time it is read.
  expect(open.waiting).toBeGreaterThanOrEqual(1);
  expect(open.waiting).toBeLessThanOrEqual(captives);
  const door = open.door!;
  // With no bare ground (a phone's full tab) the door stands in the log line, which is its own. A desktop has ground.
  const log = await hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
  const inLog = JSON.stringify(door) === JSON.stringify(log);
  if (info.project.name !== "phone") expect(inLog, "the door stands on the table").toBe(false);
  if (!inLog) {
    const controls = (await hook<[string, Rect][]>(page, "__mcBoardDebug", "allFocusRects"))!;
    for (const [key, rect] of controls) if (!key.startsWith("story")) expect(overlaps(door, rect), key).toBe(false);
  }
  await page.screenshot({ path: info.outputPath("cell-door.png") });
  await waitFor(
    async () => {
      const state = (await scenery<CellDoor>(page, "cellDoor"))!;
      return state.waiting === 0 && !state.door ? true : null;
    },
    "every door goes",
    30_000,
  );
  expect(errors).toEqual([]);
});

/**
 * Every seat ends its turn, the villain phase plays and its recap is closed: from the next player phase the review
 * handle stands (on a desktop's largest cards, only once the play area scrolls into view).
 */
async function playAVillainPhase(page: Page): Promise<void> {
  await withStore(
    page,
    `for (const seat of store.state.game.players) { await store.dispatch({ type: "endTurn", playerId: seat.playerId });
      ${ANSWER_ALL} }`,
  );
  let clearSince = Date.now();
  await waitFor(
    async () => {
      const scenes = await activeScenes(page);
      if (scenes.includes("VillainPhaseOverlay")) {
        const close = await continueRect(page);
        if (close) await pressAt(page, close.x + close.width / 2, close.y + close.height / 2);
        clearSince = Date.now();
        return null;
      }
      await clearTheTable(page);
      await withStore(page, ANSWER_ALL);
      if ((await withStore<number>(page, "return store.state.game.round;")) < 2) clearSince = Date.now();
      return Date.now() - clearSince > 2500 ? true : null;
    },
    "the next player phase",
    60_000,
  );
  await settle(page, { quietMs: 800, maxMs: 8000 });
}

/** Opens a phone tab by its label. */
async function openTab(page: Page, tab: string): Promise<void> {
  const label = await waitForBoardText(page, new RegExp(`^${tab}$`, "i"), `the ${tab} tab`);
  await page.touchscreen.tap(label.x, label.y);
  await waitFor(async () => ((await hook(page, "__mcBoardDebug", "activeTab")) === tab ? true : null), `${tab} opened`);
  await settle(page, { quietMs: 600, maxMs: 8000 });
}

const markRect = async (page: Page, name: string): Promise<Rect | null> =>
  (await hook<Record<string, { rect: Rect | null }>>(page, "__mcBoardDebug", "scenery"))?.[name]?.rect ?? null;

async function expectClear(page: Page, mark: Rect, handleUp: boolean): Promise<void> {
  const controls = (await hook<[string, Rect][]>(page, "__mcBoardDebug", "allFocusRects"))!;
  if (handleUp) expect(controls.map(([key]) => key)).toContain("villain-review");
  // The story bubble is drawn after the mark and may stand over it.
  for (const [key, rect] of controls) if (!key.startsWith("story")) expect(overlaps(mark, rect), key).toBe(false);
}

for (const { name, campaign, stop } of [
  { name: "gauntlet", campaign: "mts", stop: "afterIssue2" },
  { name: "blackFlower", campaign: "shadowland", stop: "fresh" },
]) {
  test(`the ${name} mark stands clear with the review handle up, and comes back`, async ({ page }, info) => {
    test.setTimeout(240_000);
    const phone = info.project.name === "phone";
    const errors = trackPageErrors(page);
    // A desktop table scrolls at the largest card size (the suite's other settings stand); a phone changes tab instead.
    if (!phone)
      await page.addInitScript(() => {
        const settings = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as object;
        localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardSize: "xlarge" }));
      });
    await openBattle(page, campaign, stop);
    await playAVillainPhase(page);
    // A phone's Me tab may have no room for it: the first tab that does.
    let home = await markRect(page, name);
    let at = "me";
    for (const tab of phone ? ["threat", "enemies", "team"] : []) {
      if (home) break;
      await openTab(page, (at = tab));
      home = await markRect(page, name);
    }
    expect(home, "the mark is drawn").not.toBeNull();
    // A desktop's largest cards put the play area, and with it the handle, below the fold until the table scrolls.
    await expectClear(page, home!, phone);
    await page.screenshot({ path: info.outputPath(`${name}.png`) });

    if (phone) {
      await openTab(page, at === "me" ? "threat" : "me");
      await openTab(page, at);
    } else {
      const table = page.viewportSize()!;
      await page.mouse.move(table.width / 2, table.height / 3);
      await page.mouse.wheel(0, 120);
      await settle(page, { quietMs: 400, maxMs: 3000 });
      const scrolled = await markRect(page, name);
      expect(scrolled, "the mark is drawn on the scrolled table").not.toBeNull();
      await expectClear(page, scrolled!, true);
      await page.mouse.wheel(0, -2000);
      await settle(page, { quietMs: 600, maxMs: 8000 });
    }
    expect(await markRect(page, name), "back at its first place").toEqual(home);
    expect(errors).toEqual([]);
  });
}

/**
 * The Reality Stone set on the table as one more command would leave it: no command puts a named Stone into play, and
 * what is under test is the burst, not how Thanos brings the Stone out.
 */
const A_STONE_ARRIVES = `const game = store.state.game;
  const stone = Object.values(game.instances).find((i) => i.cardId === "21132");
  store.state.game = { ...game,
    instances: { ...game.instances, [stone.instanceId]: { ...stone, faceup: true } },
    villainArea: [...game.villainArea.filter((id) => id !== stone.instanceId), stone.instanceId] };
  store.state.version += 1;
  store.state.lastEvents = [];
  store.republish();`;

type Gauntlet = { rect: Rect | null; flaring: string[]; playing: string[] };

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("an arriving Stone's burst plays on the row with nothing over it", async ({ page }, info) => {
    test.setTimeout(240_000);
    const phone = info.project.name === "phone";
    const errors = trackPageErrors(page);
    await openBattle(page, "mts", "afterIssue2");
    const gauntlet = async (): Promise<Gauntlet | null> =>
      (await hook<{ gauntlet: Gauntlet }>(page, "__mcBoardDebug", "scenery"))?.gauntlet ?? null;
    await waitFor(
      async () => {
        await clearTheTable(page);
        return (await gauntlet()) ? true : null;
      },
      "the table",
      30_000,
    );
    await settle(page, { quietMs: 800, maxMs: 8000 });
    // A phone's Me tab may have no room for the row; its Team tab has.
    if (phone) await openTab(page, "team");
    await withStore(page, A_STONE_ARRIVES);
    // A story bubble over the row holds the burst back until it has gone.
    const playing = await waitFor(
      async () => {
        const state = await gauntlet();
        return state?.rect && state.playing.length > 0 ? state : null;
      },
      "the burst",
      60_000,
    );
    await page.screenshot({ path: info.outputPath("gauntlet-flare.png") });
    expect(playing.playing).toEqual(["21132"]);
    const story = await hook<{ rects: Rect[]; parts: Rect[] } | null>(page, "__mcBoardDebug", "story");
    for (const rect of [...(story?.rects ?? []), ...(story?.parts ?? [])])
      expect(overlaps(playing.rect!, rect), "the story line").toBe(false);
    await waitFor(async () => ((await gauntlet())!.flaring.length === 0 ? true : null), "the burst ends", 15_000);
    expect(errors).toEqual([]);
  });
});
