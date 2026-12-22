import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide, startGame } from "./wave6-helpers-b.js";
import { deckNames, fakeSyncServer, gameIds, putDeck, type FakeSyncServer } from "./sync-ui-helpers.js";
import {
  ACCOUNT,
  ANDROID_USER_AGENT,
  DATA_KEY,
  PAGE,
  SPACE,
  TOKEN,
  installApp,
  pickFile,
  signIn,
  stop,
} from "./account-data-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";

/**
 * "Your data" on the signed-in Account page (#1159): export this device's saves, then import a save file that holds one
 * game and one deck more. Cancel writes nothing; Add everything adds only what is missing; Replace, asked first, leaves
 * only the file's saves here and in the cloud. The sign-in is the installed
 * app's (a typed code, so no Clerk), as in `account-existing-saves.spec.ts`. `SHOT_DIR` saves each step at every size.
 */
test.use({ userAgent: ANDROID_USER_AGENT });

const SHOTS = process.env.SHOT_DIR ?? "";

/** The logical keys of the cloud's games and decks still there, opened with the account's data key. */
async function cloudSaves(page: Page, cloud: FakeSyncServer): Promise<string[]> {
  const records = [...(cloud.spaces.get(SPACE)?.records ?? [])].flatMap(([key, record]) =>
    record.deleted || !record.data ? [] : [{ key, data: record.data }],
  );
  return page.evaluate(
    async ({ records, session }) => {
      const account = (await import("/src/sync/account/account-session.ts")) as unknown as {
        accountCredentials: (stored: object) => Promise<object>;
      };
      const sync = (await import("/src/sync/sync-records.ts")) as unknown as {
        openRecord: (creds: object, key: string, data: string) => Promise<{ key: string }>;
      };
      const creds = await account.accountCredentials(session);
      const opened = await Promise.all(records.map((record) => sync.openRecord(creds, record.key, record.data)));
      return opened
        .map((record) => record.key)
        .filter((key) => /^game:.+:meta$/.test(key) || key.startsWith("db:mc-decks:decks:"))
        .sort();
    },
    { records, session: { token: TOKEN, accountId: ACCOUNT, spaceId: SPACE, dataKey: DATA_KEY } },
  );
}

test("export, then import a file beside the account's saves", async ({ page, context }) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const cloud = fakeSyncServer();
  await cloud.install(context);
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 11 });
  await settle(page);
  await putDeck(page, "deck-mine", "This Device's Deck");
  const [game] = await gameIds(page);
  await installApp(context);
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account");
  await waitForScene(page, "Account", 30_000);
  await signIn(page, context);
  await shotAtSizes(page, SHOTS, "account-your-data");

  // The Android app's export goes to a native Save dialog the fake shell lacks, and other phones' to a share sheet:
  // without either, the file comes out as a download.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (X11; Linux x86_64)" });
    Object.defineProperty(navigator, "canShare", { value: undefined });
  });
  const download = page.waitForEvent("download");
  await stop(page, "data-export").click();
  const exported = await readFile(await (await download).path(), "utf8");
  await expect(page.locator(PAGE)).toContainText("Exported.");

  // The same file with one more finished game and one more deck.
  const file = JSON.parse(exported) as {
    databases: Record<string, { stores: Record<string, Record<string, unknown>[]> }>;
  };
  const saves = file.databases["mc-saves"]!.stores;
  const mine = saves.games![0]!;
  saves.games!.push({ ...mine, id: "from-file", status: "won", updatedAt: Date.now() });
  for (const name of ["baselines", "commands"]) {
    saves[name]!.push(...saves[name]!.map((row) => ({ ...row, gameId: "from-file" })));
  }
  file.databases["mc-decks"]!.stores.decks!.push({ id: "deck-file", name: "The File's Deck", updatedAt: 1 });
  const text = JSON.stringify(file);

  await pickFile(page, "not a save file");
  await expect(page.locator(PAGE)).toContainText("isn't a Marvel Champions save file");

  await pickFile(page, text);
  await expect(stop(page, "import-all")).toBeVisible();
  await expect(page.locator(PAGE)).toContainText("2 games");
  await shotAtSizes(page, SHOTS, "account-import-preview");
  await stop(page, "import-games").click();
  await expect(page.locator(`${PAGE} mc-check-row`)).toHaveCount(2);
  await shotAtSizes(page, SHOTS, "account-import-games");
  await page.keyboard.press("Escape");
  await expect(stop(page, "import-all")).toBeVisible();
  await stop(page, "import-cancel").click();
  await expect(stop(page, "data-export")).toBeVisible();
  expect(await gameIds(page)).toEqual([game]);
  expect(await deckNames(page)).toEqual(["This Device's Deck"]);

  const wide = page.viewportSize()!;
  await page.setViewportSize({ width: 375, height: 667 });
  await pickFile(page, text);
  await stop(page, "import-all").click();
  await expect(page.locator(PAGE)).toContainText("Added 1 game, 0 campaigns and 1 deck.");
  // On a small phone the page is longer than the screen: what the import said must be in view.
  await expect(page.locator(`${PAGE} mc-account-data .status`)).toBeInViewport();
  await page.setViewportSize(wide);
  await shotAtSizes(page, SHOTS, "account-imported");
  await waitFor(
    async () => ((await deckNames(page)).includes("The File's Deck") ? true : null),
    "the file's deck is added",
    30_000,
  );
  expect((await gameIds(page)).sort()).toEqual([game, "from-file"].sort());

  // Replace with a file holding only the added game and deck.
  for (const name of ["games", "baselines", "commands"]) {
    saves[name] = saves[name]!.filter((row) => (row.gameId ?? row.id) === "from-file");
  }
  const decks = file.databases["mc-decks"]!.stores;
  decks.decks = decks.decks!.filter((row) => row.id === "deck-file");
  await pickFile(page, JSON.stringify(file));
  await stop(page, "import-replace").click();
  await expect(page.locator(PAGE)).toContainText("can't be undone");
  // Counted after a sync: what the account holds, not what the device held when the file was picked.
  await expect(page.locator(PAGE)).toContainText("Deleted: this account's 2 games, 0 campaigns and 2 decks");
  await shotAtSizes(page, SHOTS, "account-import-replace");
  await stop(page, "replace-cancel").click();
  await expect(stop(page, "import-all")).toBeVisible();
  expect((await gameIds(page)).sort()).toEqual([game, "from-file"].sort());
  expect(await deckNames(page)).toContain("This Device's Deck");

  await stop(page, "import-replace").click();
  await stop(page, "replace-confirm").click();
  await expect(page.locator(PAGE)).toContainText("Replaced.", { timeout: 60_000 });
  await waitFor(
    async () => ((await deckNames(page)).join() === "The File's Deck" ? true : null),
    "only the file's deck is here",
    30_000,
  );
  expect(await gameIds(page)).toEqual(["from-file"]);
  await waitFor(
    async () =>
      (await cloudSaves(page, cloud)).join() === "db:mc-decks:decks:deck-file,game:from-file:meta" ? true : null,
    "only the file's saves are in the cloud",
    30_000,
  );
  expect(errors).toEqual([]);
});
