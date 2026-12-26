import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "./helpers.js";
import { hook, openApp, type Rect } from "./wave6-helpers-b.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";

/**
 * Two signature moments (#1682), with the suite's reduced motion: Mojo Mania's title card comes up, ends and leaves its
 * show's tint; The Rise of Red Skull's cell door opens for each captive a real thwart frees, covers no control, and goes.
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

const ANSWER_ALL = `for (let i = 0; i < 20; i++) { const l = store.state.legal?.actions; if (l?.kind !== "choice") break;
  await store.resolveChoice(l.choice.options.slice(0, l.choice.minSelections).map((o) => o.optionId)); }`;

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
  await waitFor(
    async () => ((await hook(page, "__mcBoardDebug", "missionCard")) ? true : null),
    "mission card",
    30_000,
  );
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
  expect(open.waiting).toBe(captives);
  const door = open.door!;
  // With no bare ground (a phone's full tab) the door stands in the log line, which is its own.
  const log = await hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
  if (!log || JSON.stringify(door) !== JSON.stringify(log)) {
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
