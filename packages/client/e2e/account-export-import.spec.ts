import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide, startGame } from "./wave6-helpers-b.js";
import { deckNames, fakeSyncServer, gameIds, putDeck } from "./sync-ui-helpers.js";
import { ANDROID_USER_AGENT, PAGE, installApp, pickFile, signIn, stop } from "./account-data-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";

/**
 * "Your data" on the signed-in Account page (#1159): export this device's saves, then import a save file that holds one
 * game and one deck more. Cancel writes nothing; Add everything adds only what is missing. The sign-in is the installed
 * app's (a typed code, so no Clerk), as in `account-existing-saves.spec.ts`. `SHOT_DIR` saves each step at every size.
 */
test.use({ userAgent: ANDROID_USER_AGENT });

const SHOTS = process.env.SHOT_DIR ?? "";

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
  expect(errors).toEqual([]);
});
