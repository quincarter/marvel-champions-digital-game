import { expect, test, type Page } from "@playwright/test";
import { clickFocus, isSceneUp, pressKey, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { laidOut, newGame, openGame } from "./helpers.js";

/**
 * Picking a mat (#659) from Table view and from Settings changes the table behind the panel at once, is still the pick
 * after a reload, and needs no network.
 */

/** The colour that leads the hero's mat as printed: the lower of the two mats on the table. */
const heroMat = (page: Page) =>
  page.evaluate(() => {
    type Image = { y: number; visible: boolean; texture: { key: string; getSourceImage(): CanvasImageSource } };
    const game = (
      window as unknown as { __mcGame: { scene: { getScene(k: string): { children: { list: Image[] } } } } }
    ).__mcGame;
    const mats = game.scene
      .getScene("Board")
      .children.list.filter((made) => made.visible && made.texture?.key.startsWith("table-mat:"))
      .sort((a, b) => a.y - b.y);
    if (mats.length < 2) return "none";
    const dot = document.createElement("canvas");
    dot.width = dot.height = 1;
    const draw = dot.getContext("2d")!;
    draw.drawImage(mats.at(-1)!.texture.getSourceImage(), 0, 0, 1, 1);
    const [red = 0, , blue = 0] = draw.getImageData(0, 0, 1, 1).data;
    return red > blue + 20 ? "red" : blue > red + 20 ? "blue" : "neither";
  });

const heroMatIs = (page: Page, colour: "red" | "blue") =>
  waitFor(async () => ((await heroMat(page)) === colour ? true : null), `a ${colour} mat under the hero`);

/** A tile of the hero's shelf, in whichever panel is up. */
const tile = (page: Page, mat: string) => page.locator(`[data-stop$="hero-${mat}"]`).filter({ visible: true });

/** Spider-Man's own mat is red; the Leadership pages print the same hero in blue. */
async function pickInTableView(page: Page, mat: string): Promise<void> {
  await clickFocus(page, "tableView");
  await tile(page, mat).click();
}

async function closeTableView(page: Page): Promise<void> {
  await page.locator('mc-table-view-page [data-stop="done"]').click();
  await page.locator("mc-table-view-page").waitFor({ state: "detached" });
  await settle(page);
}

async function pickInSettings(page: Page, mat: string): Promise<void> {
  await clickFocus(page, "tableView");
  await page.locator('[data-stop="all-settings"]').click();
  await waitFor(async () => ((await isSceneUp(page, "SettingsOverlay")) ? true : null), "Settings is up");
  await tile(page, mat).click();
}

async function closeSettings(page: Page): Promise<void> {
  for (
    let i = 0;
    i < 3 && ((await isSceneUp(page, "SettingsOverlay")) || (await isSceneUp(page, "TableViewOverlay")));
    i++
  )
    await pressKey(page, "Escape");
  if (await isSceneUp(page, "PauseOverlay")) await pressKey(page, "Escape");
  await settle(page);
}

async function reloadGame(page: Page): Promise<void> {
  await page.reload();
  await openApp(page);
  await newGame(page);
}

test("a mat picked in Table view, then in Settings, is on the table at once and after a reload", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  await heroMatIs(page, "red");

  await pickInTableView(page, "leadership-pages");
  // With the panel still up, the table behind it has changed.
  await heroMatIs(page, "blue");
  await closeTableView(page);
  await reloadGame(page);
  await heroMatIs(page, "blue");

  await pickInSettings(page, "web-slinger");
  await heroMatIs(page, "red");
  await closeSettings(page);
  await reloadGame(page);
  await laidOut(page);
  await heroMatIs(page, "red");
  expect(errors).toEqual([]);
});

test("mats are picked with the network off, and are still picked afterwards", async ({ page, context }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  await heroMatIs(page, "red");
  // What the two panels are made of is fetched while there is a network, as an installed app has it on disk.
  await pickInTableView(page, "web-slinger");
  await closeTableView(page);
  await pickInSettings(page, "web-slinger");
  await closeSettings(page);

  await context.setOffline(true);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await pickInTableView(page, "leadership-pages");
  await heroMatIs(page, "blue");
  await closeTableView(page);
  await pickInSettings(page, "web-slinger");
  await heroMatIs(page, "red");
  await tile(page, "leadership-pages").click();
  await heroMatIs(page, "blue");
  await closeSettings(page);

  await context.setOffline(false);
  await reloadGame(page);
  await heroMatIs(page, "blue");
  expect(errors).toEqual([]);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mc-settings"))).toContain("leadership-pages");
});
