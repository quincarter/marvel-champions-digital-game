import { writeFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { clickText, isSceneUp, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openSaveData, SAVE_DATA } from "./save-transfer-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";
import { declineMulligans, openApp, startGame } from "./wave6-helpers-b.js";

/**
 * A save-data import while the game is open in a second tab (PR #1447 review), with the browser's own locks, channel and
 * reloads (`save-data/session-gate.ts`; its unit tests have fakes for them). Tab 2 has a game on the table and writes old
 * data the whole time; tab 1 restores. What the file holds is what is left, and tab 2 comes back into its game as the file
 * has it. Where tab 2 does not answer, nothing is replaced and neither tab reloads. Desktop only: the file picker is the
 * browser's, and phones show one tab.
 */

test.beforeEach(({ page: _page }, info) => {
  test.skip(info.project.name !== "desktop", "the file picker is the desktop browser's");
  test.setTimeout(180_000);
});

const MARK = "mc-e2e-two-tabs";
const sheet = (page: Page) => page.locator('#mc-ui [data-scene="SaveDataOverlay"] mc-save-data-page');

const setMark = (page: Page, value: string) =>
  page.evaluate(([key, text]) => localStorage.setItem(key!, text!), [MARK, value]);
const markOf = (page: Page) => page.evaluate((key) => localStorage.getItem(key), MARK);

/** Tells this document from the one a reload brings. */
const tagDocument = (page: Page) => page.evaluate(() => void ((window as { __e2eOld?: boolean }).__e2eOld = true));
/** Null while the page is between two documents. */
const isOldDocument = (page: Page): Promise<boolean | null> =>
  page.evaluate(() => (window as { __e2eOld?: boolean }).__e2eOld === true).catch(() => null);

/** The stored game's moves, as JSON, or null where it is not stored. */
const storedMoves = (page: Page, id: string): Promise<string[] | null> =>
  page.evaluate(async (gameId) => {
    const { IdbGameStorage } = (await import("/src/engine/idb-game-storage.ts")) as never as {
      IdbGameStorage: new () => { load(id: string): Promise<{ commands: unknown[] } | null> };
    };
    const game = await new IdbGameStorage().load(gameId);
    return game ? game.commands.map((command) => JSON.stringify(command)) : null;
  }, id);

/** Tab 1 on Title, tab 2 with a game on the table, past the point the save file was made at. */
async function twoTabs(context: BrowserContext, one: Page, info: TestInfo) {
  await openApp(one);
  const two = await context.newPage();
  const errors = trackPageErrors(two);
  await openApp(two);
  await startGame(two, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
  const id = await waitFor(
    () => two.evaluate(() => new URLSearchParams(location.search).get("game")),
    "the game in tab 2's address",
    15_000,
  );
  await waitFor(() => storedMoves(two, id), "tab 2's game stored", 15_000);

  await setMark(two, "file");
  const file = await two.evaluate(async () => {
    const { exportSaveData } = (await import("/src/save-data/save-data.ts")) as never as {
      exportSaveData: () => Promise<unknown>;
    };
    return JSON.stringify(await exportSaveData());
  });
  const path = info.outputPath("save.json");
  writeFileSync(path, file);
  const inFile = (await storedMoves(two, id))!;

  // Tab 2 plays on.
  await setMark(two, "mine");
  await declineMulligans(two);
  await waitFor(
    async () => ((await storedMoves(two, id))!.length > inFile.length ? true : null),
    "tab 2's game further on than the file's",
    15_000,
  );
  await tagDocument(one);
  await tagDocument(two);
  return { two, id, path, inFile, errors };
}

async function pickFile(page: Page, path: string): Promise<void> {
  await openSaveData(page);
  const choosing = page.waitForEvent("filechooser");
  await clickStop(page, "row:import", SAVE_DATA);
  await (await choosing).setFiles(path);
  await expect(sheet(page).locator('[data-stop="replace"]')).toBeVisible();
  // The confirm says what the other tabs are in for.
  await expect(sheet(page)).toContainText("Any other open tab of the game will reload");
}

test("a restore beside a tab with a game open: that tab's writes are lost, the file's data stays, and it plays on", async ({
  page: one,
  context,
}, info) => {
  const { two, id, path, inFile, errors } = await twoTabs(context, one, info);
  await pickFile(one, path);

  // The old session of tab 2: its cached entries, and the next move on a log as long as the file's, which only the
  // restored game has. It stops with its document and not before.
  await two.evaluate(
    async ([mark, gameId, seq]) => {
      const { IdbGameStorage } = (await import("/src/engine/idb-game-storage.ts")) as never as {
        IdbGameStorage: new () => {
          append(id: string, seq: number, command: unknown, progress: unknown): Promise<void>;
        };
      };
      const games = new IdbGameStorage();
      setInterval(() => {
        localStorage.setItem(mark, "stale");
        games.append(gameId, seq, { type: "stale" }, { commandCount: seq + 1 }).catch(() => undefined);
      }, 5);
    },
    [MARK, id, inFile.length] as const,
  );
  await waitFor(async () => ((await markOf(one)) === "stale" ? true : null), "tab 2's old session writing", 10_000);

  // A plain click: the page reloads under the press.
  await sheet(one).locator('[data-stop="replace"]').click();
  for (const [page, name] of [
    [one, "tab 1"],
    [two, "tab 2"],
  ] as const) {
    await waitFor(async () => ((await isOldDocument(page)) === false ? true : null), `${name} reloaded`, 40_000);
  }
  await waitForScene(one, "Title", 40_000);
  // Back into its own game, from its address: at the file's point, the opening hand.
  await waitForScene(two, "SetupDeal", 60_000);
  expect(await markOf(one)).toBe("file");
  expect(await markOf(two)).toBe("file");
  expect(await storedMoves(two, id)).toEqual(inFile);
  // Nothing to report on tab 1: the import went through.
  await settle(one);
  expect(await isSceneUp(one, SAVE_DATA)).toBe(false);

  // It plays on from there, and what it plays is saved.
  await clickText(two, "KEEP ALL", { sceneKey: "SetupDeal" });
  await waitFor(
    async () => ((await storedMoves(two, id))!.length > inFile.length ? true : null),
    "tab 2's next move saved",
    15_000,
  );
  expect((await storedMoves(two, id))!.slice(0, inFile.length)).toEqual(inFile);
  expect(errors).toEqual([]);
});

test("a tab that does not answer: nothing is replaced and neither tab reloads", async ({
  page: one,
  context,
}, info) => {
  const { two, id, path } = await twoTabs(context, one, info);
  await pickFile(one, path);
  const before = await storedMoves(one, id);

  // Tab 2's main thread is busy: it holds its lock and hears nothing.
  const busy = two.evaluate(() => {
    const until = Date.now() + 15_000;
    while (Date.now() < until);
  });
  await sheet(one).locator('[data-stop="replace"]').click();
  await expect(sheet(one)).toContainText("still open in another tab", { timeout: 12_000 });
  expect(await isOldDocument(one)).toBe(true);
  expect(await markOf(one)).toBe("mine");
  expect(await storedMoves(one, id)).toEqual(before);

  await busy;
  // It hears the question now, long after it was given up, and stays where it is.
  await two.waitForTimeout(1500);
  expect(await isOldDocument(two)).toBe(true);
  expect(await isSceneUp(two, "Board")).toBe(true);
  expect(await storedMoves(two, id)).toEqual(before);
});

test("a tab still on a version from before the import looked for others: refused until it is closed", async ({
  page: one,
  context,
}, info) => {
  const { two, id, path } = await twoTabs(context, one, info);
  await two.close();
  // Stands in for that version: a page at one of the game's addresses that takes no lock and hears nothing.
  await context.route("**/older-version", (route) => route.fulfill({ contentType: "text/html", body: "<p>old</p>" }));
  const old = await context.newPage();
  await old.goto("/older-version");

  await pickFile(one, path);
  const before = await storedMoves(one, id);
  await sheet(one).locator('[data-stop="replace"]').click();
  await expect(sheet(one)).toContainText("still open in another tab", { timeout: 20_000 });
  expect(await isOldDocument(one)).toBe(true);
  expect(await markOf(one)).toBe("mine");
  expect(await storedMoves(one, id)).toEqual(before);

  await old.close();
  const choosing = one.waitForEvent("filechooser");
  await clickStop(one, "row:import", SAVE_DATA);
  await (await choosing).setFiles(path);
  await sheet(one).locator('[data-stop="replace"]').click();
  await waitFor(async () => ((await isOldDocument(one)) === false ? true : null), "tab 1 reloaded", 40_000);
  await waitForScene(one, "Title", 40_000);
  expect(await markOf(one)).toBe("file");
});

test("with no connection: refused, as the page has to come from the site again; nothing reloads or is replaced", async ({
  page: one,
  context,
}, info) => {
  const { two, id, path } = await twoTabs(context, one, info);
  await pickFile(one, path);
  const before = await storedMoves(one, id);
  await context.setOffline(true);
  await sheet(one).locator('[data-stop="replace"]').click();
  await expect(sheet(one)).toContainText("the website can't be reached", { timeout: 15_000 });
  await context.setOffline(false);
  expect(await isOldDocument(one)).toBe(true);
  expect(await isOldDocument(two)).toBe(true);
  expect(await markOf(one)).toBe("mine");
  expect(await storedMoves(one, id)).toEqual(before);
});
