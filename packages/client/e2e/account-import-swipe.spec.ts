import { expect, test, type Page } from "@playwright/test";
import { installPageHelpers, settle, trackPageErrors } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide, startGame } from "./wave6-helpers-b.js";
import { fakeSyncServer } from "./sync-ui-helpers.js";
import { ANDROID_USER_AGENT, PAGE, installApp, pickFile, signIn, stop } from "./account-data-helpers.js";

/**
 * Issue #227 on "Choose games" (#1159): the file's games scroll between a row of buttons above and one below, so a swipe
 * that starts on a row and lifts over another row or a button must scroll or do nothing, never tick or press.
 */
test.use({ userAgent: ANDROID_USER_AGENT });

const GAMES = 30;

/** A finger's drag from `from` to `to`, lifted at `to`. */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const steps = 10;
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at(i), id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

/** This device's game, as a save file holding `GAMES` copies of it under other ids. */
async function saveFileOfGames(page: Page): Promise<string> {
  return page.evaluate(async (count) => {
    const io = (await import("/src/save-data/save-data.ts")) as unknown as { exportSaveData: () => Promise<object> };
    const file = (await io.exportSaveData()) as {
      databases: Record<string, { stores: Record<string, Record<string, unknown>[]> }>;
    };
    const games = file.databases["mc-saves"]!.stores.games!;
    const mine = games[0]!;
    for (let i = 0; i < count; i++) games.push({ ...mine, id: `from-file-${i}`, updatedAt: Date.now() - i * 60_000 });
    return JSON.stringify(file);
  }, GAMES);
}

const centre = async (page: Page, selector: string) => {
  const box = (await page.locator(selector).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("a swipe over the games checklist ticks and presses nothing", async ({ page, context }, info) => {
  test.skip(info.project.name !== "phone", "a touch swipe");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const cloud = fakeSyncServer();
  await cloud.install(context);
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 11 });
  await settle(page);
  const text = await saveFileOfGames(page);
  await installApp(context);
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account");
  await waitForScene(page, "Account", 30_000);
  await signIn(page, context);
  await pickFile(page, text);
  await stop(page, "import-games").click();

  const rows = page.locator(`${PAGE} mc-check-row`);
  const ticked = page.locator(`${PAGE} mc-check-row[checked]`);
  await expect(rows).toHaveCount(GAMES + 1);
  await expect(ticked).toHaveCount(GAMES);
  await settle(page);
  const list = (await page.locator(`${PAGE} mc-account-game-pick .list`).boundingBox())!;
  const x = list.x + list.width / 2;
  const scrolled = () =>
    page.locator(`${PAGE} mc-account-game-pick .list`).evaluate((element) => (element as HTMLElement).scrollTop);
  const untouched = async () => {
    await settle(page);
    await expect(ticked).toHaveCount(GAMES);
    await expect(rows).toHaveCount(GAMES + 1);
  };

  // Up the list, lifting over another row.
  await swipe(page, { x, y: list.y + list.height - 20 }, { x, y: list.y + 20 });
  await expect.poll(scrolled).toBeGreaterThan(0);
  await untouched();
  // From a row, lifting on "Select none" above and on "Add" and "Cancel" below.
  for (const key of ["pick-none", "pick-add", "pick-cancel"]) {
    await swipe(page, { x, y: list.y + list.height / 2 }, await centre(page, `${PAGE} [data-stop="${key}"]`));
    await untouched();
  }
  // A tap still ticks.
  await rows.nth(10).tap();
  await expect(ticked).toHaveCount(GAMES - 1);
  expect(errors).toEqual([]);
});
