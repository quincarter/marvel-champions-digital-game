import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  findText,
  isSceneUp,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
  waitForText,
} from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

/** A game set up on the two mats (#659): the scene plays, a press only skips it, and the mulligan answers. */

interface Setup {
  readonly motion: "opening" | "swap" | "closing" | null;
  readonly elapsed: number;
  readonly total: number;
}

type Debug = {
  __mcSetupDealDebug: {
    table(): Setup | null;
    rects(): [string, Rect][];
    selected(): string[];
    focus(): string | null;
  };
};

const table = (page: Page) =>
  page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug?.table() ?? null) as Promise<Setup | null>;
const selected = (page: Page) =>
  page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug.selected()) as Promise<string[]>;
const focused = (page: Page) =>
  page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug.focus() ?? "") as Promise<string>;
const rects = async (page: Page) =>
  new Map(await page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug.rects()));

const hand = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");

async function open(page: Page): Promise<void> {
  await keepLayout(page);
  await openApp(page, "screen=setup-deal&unlock=all&scenario=klaw&deck=core-iron-man-aggression", {
    landing: "SetupDeal",
  });
}

/** The table set and the hand dealt: nothing moving, and the mulligan asked. */
async function dealt(page: Page): Promise<void> {
  await waitForText(page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 60_000 });
  await waitFor(async () => ((await table(page))?.motion === null ? true : null), "nothing on the move", 30_000);
  await settle(page);
}

async function firstTurn(page: Page): Promise<void> {
  await waitFor(async () => ((await isSceneUp(page, "Board")) ? true : null), "the first turn", 30_000);
  await laidOut(page);
}

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the scene plays, and a press on a control during it skips it and does nothing else", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page);
    // Caught in the page, as soon as the table's way in has had a frame.
    await page.waitForFunction(
      () => {
        const now = (window as unknown as Debug).__mcSetupDealDebug?.table();
        return now?.motion === "opening" && now.total > 0 && now.elapsed >= 0;
      },
      undefined,
      { polling: "raf", timeout: 60_000 },
    );
    const menu = centre((await rects(page)).get("menu")!);
    await page.mouse.move(menu.x, menu.y);
    const before = (await table(page))!;
    expect(before.motion, "still coming in when pressed").toBe("opening");
    expect(before.elapsed).toBeLessThan(before.total - 400);
    await page.mouse.down();
    await page.waitForTimeout(100);
    await page.mouse.up();
    // Ended by the press, not by its own clock.
    expect((await table(page))!.motion).not.toBe("opening");
    await page.waitForTimeout(700);
    expect(await activeScenes(page), "the press opened what lay under it").not.toContain("PauseOverlay");

    // The same place does open Pause once nothing moves.
    await dealt(page);
    // The bar the table has once the game starts, not the long table's.
    expect(await findText(page, "≡", "SetupDeal")).toHaveLength(1);
    expect(await findText(page, "MENU", "SetupDeal")).toHaveLength(0);
    await page.mouse.down();
    await page.waitForTimeout(100);
    await page.mouse.up();
    await waitFor(async () => ((await isSceneUp(page, "PauseOverlay")) ? true : null), "Pause opens");
    expect(errors).toEqual([]);
  });
});

test("the mulligan is answered by mouse", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await open(page);
  await dealt(page);
  const cards = await hand(page);
  const thrown = cards[1]!;
  const spot = centre((await rects(page)).get(`option:${thrown}`)!);
  await page.mouse.click(spot.x, spot.y);
  await waitFor(async () => ((await selected(page)).includes(thrown) ? true : null), "the card is picked");
  await settle(page);
  const confirm = centre((await rects(page)).get("confirm")!);
  await page.mouse.click(confirm.x, confirm.y);
  await firstTurn(page);
  const after = await hand(page);
  expect(after).toHaveLength(cards.length);
  expect(after).not.toContain(thrown);
  expect(errors).toEqual([]);
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
])
  test(`the mulligan is answered by keyboard at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await open(page);
    await dealt(page);
    const cards = await hand(page);
    const tabTo = async (key: string): Promise<void> => {
      for (let i = 0; i < 40 && (await focused(page)) !== key; i++) await pressKey(page, "Tab");
      expect(await focused(page)).toBe(key);
    };
    const thrown = cards[2]!;
    await tabTo(`option:${thrown}`);
    await pressKey(page, "Enter");
    expect(await selected(page)).toEqual([thrown]);
    await tabTo("confirm");
    await pressKey(page, "Enter");
    await firstTurn(page);
    const after = await hand(page);
    expect(after).toHaveLength(cards.length);
    expect(after).not.toContain(thrown);
    expect(errors).toEqual([]);
  });
