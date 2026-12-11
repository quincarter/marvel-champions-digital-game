import { expect, test, type Browser, type Page } from "@playwright/test";
import { isPhonePage, settle, trackPageErrors, waitFor } from "./helpers.js";
import { clickStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp, startGame } from "./wave6-helpers-b.js";
import {
  SYNC_DATA,
  deckNames,
  fakeSyncServer,
  gameCount,
  gameIds,
  openSyncScreen,
  putDeck,
  storedSyncCode,
  syncStop,
  typeIntoJoinField,
  waitForSyncText,
  type FakeSyncServer,
} from "./sync-ui-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";

/**
 * Joining a space that already holds saves, from a device that has its own (#1159): the sync screen stops on "This device
 * already has saves" and says what each choice does. Cancel leaves the device unlinked with its saves; Use the synced
 * saves replaces them with the space's; Add this device's saves keeps both, on every linked device.
 * `SHOT_DIR` saves the step at every size.
 */

const SHOTS = process.env.SHOT_DIR ?? "";
const STEP = "This device already has saves";

async function press(page: Page, key: string): Promise<void> {
  await syncStop(page, SYNC_DATA, key);
  await clickStop(page, key, SYNC_DATA);
}

async function newDevice(browser: Browser, page: Page): Promise<Page> {
  const context = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: page.viewportSize() ?? { width: 1280, height: 800 },
    hasTouch: isPhonePage(page),
    reducedMotion: "reduce",
  });
  return context.newPage();
}

/** A device with one game of its own (that scenario) and one deck of that name, left on the Title. */
async function deviceWithSaves(
  page: Page,
  cloud: FakeSyncServer,
  scenarioId: string,
  deck: string,
  seed: number,
): Promise<void> {
  await cloud.install(page.context());
  await openApp(page);
  await startGame(page, { scenarioId, decks: ["core-spider-man-justice"], seed });
  await settle(page);
  await putDeck(page, `deck-${seed}`, deck);
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title", 30000);
}

/** Device A: its own game and deck, synced to a new space. Returns the recovery code. */
async function setUpSpace(page: Page, cloud: FakeSyncServer): Promise<string> {
  await deviceWithSaves(page, cloud, "rhino", "A Synced Deck", 43523);
  await openSyncScreen(page);
  await press(page, "sync:setup");
  await waitForSyncText(page, "Your recovery code");
  const code = (await waitFor(async () => storedSyncCode(page), "the code is saved"))!;
  await press(page, "ack");
  await waitForSyncText(page, "Status: Synced");
  return code;
}

/** Opens the join form on the device and sends the code, up to the step that asks. */
async function joinWith(device: Page, code: string, open = true): Promise<void> {
  if (open) await openSyncScreen(device);
  // After Cancel the sync screen is still up, on the join form or the menu.
  const form = (await routeStops(device, SYNC_DATA))?.stops.some((s) => s.key === "code") ?? false;
  if (!form) await press(device, "sync:join");
  await typeIntoJoinField(device, code.match(/.{5}/g)!.join("-"));
  await press(device, "join-go");
  await waitForSyncText(device, STEP);
}

test("joining a space that has saves from a device that has its own asks first; Cancel keeps it unlinked, Use the synced saves replaces its saves", async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(420_000);
  const errors = trackPageErrors(page);
  const cloud = fakeSyncServer();
  await cloud.install(context);
  const code = await setUpSpace(page, cloud);
  const [aGame] = await gameIds(page);

  const b = await newDevice(browser, page);
  await deviceWithSaves(b, cloud, "klaw", "B Own Deck", 5);
  const bOwnGames = await gameIds(b);
  expect(bOwnGames).toHaveLength(1);

  // The step says what is on each side and offers the choices; nothing has been linked or changed.
  await joinWith(b, code);
  await waitForSyncText(b, "This device: 1 game");
  await waitForSyncText(b, "The synced space already holds saves");
  for (const key of ["use-synced", "add-mine", "backup", "cancel"]) await syncStop(b, SYNC_DATA, key);
  await waitForSyncText(b, "Use the synced saves");
  await waitForSyncText(b, "Add this device's saves");
  await waitForSyncText(b, "Save a backup file first");
  expect(await storedSyncCode(b)).toBeNull();
  await shotAtSizes(b, SHOTS, "sync-join-existing");

  // Cancel: still unlinked, its own game and deck untouched, and the space was not written to.
  const records = cloud.spaces.get([...cloud.spaces.keys()][0]!)!.records.size;
  await press(b, "cancel");
  await waitFor(async () => ((await hasStep(b)) ? null : true), "the step goes");
  expect(await storedSyncCode(b)).toBeNull();
  expect(await gameIds(b)).toEqual(bOwnGames);
  expect(await deckNames(b)).toEqual(["B Own Deck"]);
  expect(cloud.spaces.get([...cloud.spaces.keys()][0]!)!.records.size).toBe(records);

  // Join again and take the synced saves: B ends with A's game and deck, and none of its own.
  await joinWith(b, code, false);
  await press(b, "use-synced");
  await waitFor(async () => ((await storedSyncCode(b)) === code ? true : null), "B is linked");
  await waitFor(
    async () => ((await deckNames(b)).includes("A Synced Deck") ? true : null),
    "A's deck arrives on B",
    30000,
  );
  await waitFor(async () => ((await gameIds(b)).includes(aGame!) ? true : null), "A's game arrives on B", 30000);
  expect(await gameIds(b)).toEqual([aGame]);
  expect(await deckNames(b)).toEqual(["A Synced Deck"]);
  expect(errors).toEqual([]);
  await b.context().close();
});

test("Add this device's saves keeps both sets of saves, and the first device receives them", async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(420_000);
  const errors = trackPageErrors(page);
  const cloud = fakeSyncServer();
  await cloud.install(context);
  const code = await setUpSpace(page, cloud);
  const [aGame] = await gameIds(page);

  const c = await newDevice(browser, page);
  await deviceWithSaves(c, cloud, "ultron", "C Own Deck", 9);
  const [cGame] = await gameIds(c);
  await joinWith(c, code);
  await press(c, "add-mine");
  await waitFor(async () => ((await storedSyncCode(c)) === code ? true : null), "C is linked");
  await waitFor(
    async () => {
      const ids = await gameIds(c);
      const decks = await deckNames(c);
      return ids.includes(aGame!) &&
        ids.includes(cGame!) &&
        decks.includes("A Synced Deck") &&
        decks.includes("C Own Deck")
        ? true
        : null;
    },
    "C holds both sets",
    30000,
  );
  expect(await gameCount(c)).toBe(2);

  // A picks C's saves up on its next sync.
  await page.evaluate(async () => {
    const wiring = (await import("/src/sync/sync-wiring.ts")) as unknown as {
      syncService: () => { syncNow: () => Promise<unknown> };
    };
    await wiring.syncService().syncNow();
  });
  await waitFor(
    async () => ((await deckNames(page)).includes("C Own Deck") ? true : null),
    "C's deck reaches A",
    30000,
  );
  await waitFor(async () => ((await gameIds(page)).includes(cGame!) ? true : null), "C's game reaches A", 30000);
  expect(errors).toEqual([]);
  await c.context().close();
});

async function hasStep(page: Page): Promise<boolean> {
  const stops = (await routeStops(page, SYNC_DATA))?.stops ?? [];
  return stops.some((s) => s.key === "use-synced");
}
