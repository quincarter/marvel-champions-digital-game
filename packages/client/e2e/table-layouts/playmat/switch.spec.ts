import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickFocus, focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { LAYOUT, cardRect, cast, centre, openGame } from "./helpers.js";
import { SCENE, clickCard, facts, manualPhase, shown, toStart } from "./villain-helpers.js";

/**
 * Changing from the usual table to the two mats and back in the middle of a game (#659): the game, a payment and an open
 * villain phase carry over, and whatever is pressed while the change plays only ends it.
 */

const INTERROGATION_ROOM = "01063";

/** The fading picture's box over the game, up for as long as the change can be seen. */
const changing = (page: Page) => page.locator("[data-table-picture]");

const changed = (page: Page) => expect(changing(page)).toHaveCount(0);

/** The usual table gives the villain no spot of his own. */
const onMats = async (page: Page) => (await zoneRect(page, "villain")) !== null;

/** Picks a layout the way a save from another device does: the table hears of it without any control being pressed. */
const pickBehind = (page: Page, id: string) =>
  page.evaluate(async (layout) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { settings: object };
    };
    appSession().settings = { ...appSession().settings, tableLayout: layout };
  }, id);

/** Picks a layout in Table view and closes it. */
async function pick(page: Page, id: string): Promise<void> {
  await clickFocus(page, "tableView");
  await expect(page.locator("mc-table-view-page")).toBeVisible();
  await page.locator(`[data-stop="layout:${id}"]`).click();
  await changed(page);
  await page.locator('[data-stop="done"]').click();
  await waitFor(async () => ((await activeScenes(page)).includes("TableViewOverlay") ? null : true), "panel closed");
  await settle(page);
}

test.use({ reducedMotion: "no-preference" });

test("changes to the usual table and back with the game as it was", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const { villain, hero } = await cast(page);
  const before = await facts(page);
  const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");

  for (const [id, mats] of [
    ["classic", false],
    [LAYOUT, true],
  ] as const) {
    await pick(page, id);
    expect(await onMats(page)).toBe(mats);
    expect(await facts(page), `the game on ${id}`).toEqual(before);
    for (const card of [villain, hero, ...hand]) await cardRect(page, card);
  }
  // And it still plays.
  await clickFocus(page, "basic:changeForm");
  await waitFor(async () => ((await facts(page)).version > before.version ? true : null), "a press is taken");
  expect(errors).toEqual([]);
});

test("changes table in the middle of a payment, which is then paid", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const room = await gameFacts<string>(
    page,
    `(s) => s.game.players[0].hand.find((i) => s.game.instances[i].cardId === '${INTERROGATION_ROOM}')`,
  );
  const [payer] = await gameFacts<string[]>(page, `(s) => s.game.players[0].hand.filter((i) => i !== '${room}')`);
  await clickFocus(page, `card:${room}`);
  await waitFor(() => focusRect(page, "cancel"), "the payment is open");
  await settle(page);
  await clickCard(page, payer!);
  const before = await facts(page);

  for (const id of ["classic", LAYOUT]) {
    await pickBehind(page, id);
    await expect(changing(page)).toHaveCount(1);
    await changed(page);
    await settle(page);
    expect(await focusRect(page, "cancel"), `the payment is still open on ${id}`).not.toBeNull();
    expect(await facts(page)).toEqual(before);
  }
  // The card picked before the change still pays.
  await clickFocus(page, "bar:0");
  await waitFor(
    async () => ((await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea")).includes(room) ? true : null),
    "the card is in play",
  );
  expect(errors).toEqual([]);
});

test("changes table with the villain phase open, and it is answered there", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await manualPhase(page);
  await openGame(page);
  const { hero } = await cast(page);
  await toStart(page);
  await shown(page, "startRect");
  const before = await facts(page);

  for (const id of ["classic", LAYOUT]) {
    await pickBehind(page, id);
    await expect(changing(page)).toHaveCount(1);
    await changed(page);
    await settle(page);
    await shown(page, "startRect");
    expect(await onMats(page)).toBe(id === LAYOUT);
    expect(await activeScenes(page)).toContain(SCENE);
    expect(await facts(page), `nothing moved on the way to ${id}`).toEqual(before);
  }
  const start = centre(await shown(page, "startRect"));
  await page.mouse.click(start.x, start.y);
  await shown(page, "useRect");
  await clickCard(page, hero);
  await clickCard(page, hero);
  await waitFor(async () => ((await facts(page)).asks === "declareDefender" ? true : null), "answered on the card");
  expect(errors).toEqual([]);
});

for (const input of ["a press", "a key", "a pad button"] as const) {
  test(`${input} during the change ends it and does nothing else`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await openGame(page);
    if (input === "a pad button") await padWake(page);
    const before = await facts(page);
    const endTurn = centre((await focusRect(page, "basic:endTurn"))!);
    await pickBehind(page, "classic");
    // Caught while it plays: the way in alone lasts longer than this takes.
    await expect(changing(page)).toHaveCount(1);
    if (input === "a press") await page.mouse.click(endTurn.x, endTurn.y);
    else if (input === "a key") await page.keyboard.press("Shift+Space");
    else await padTap(page, PAD.start);
    await expect(changing(page), "the change ends at once").toHaveCount(0, { timeout: 400 });
    await page.waitForTimeout(700);
    expect(await activeScenes(page)).toEqual(
      expect.not.arrayContaining(["EndTurnConfirmOverlay", "ChoiceOverlay", "PauseOverlay", "InspectOverlay"]),
    );
    expect(await facts(page)).toEqual(before);
    expect(await onMats(page)).toBe(false);
    expect(errors).toEqual([]);
  });
}

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the change is only a short fade, and the table takes a press straight after", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await openGame(page);
    const before = await facts(page);
    // Watches the picture from inside the page: how long it stood, and whether it was ever scaled.
    await page.evaluate(() => {
      const seen = { from: 0, to: 0, transforms: [] as string[] };
      (window as unknown as { __seen: typeof seen }).__seen = seen;
      const look = () => {
        const canvas = document.querySelector("[data-table-picture] canvas");
        if (canvas) {
          seen.from ||= performance.now();
          seen.to = performance.now();
          seen.transforms.push(getComputedStyle(canvas).transform);
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await pickBehind(page, "classic");
    await waitFor(async () => ((await onMats(page)) ? null : true), "the usual table");
    await changed(page);
    const seen = await page.evaluate(
      () => (window as unknown as { __seen: { from: number; to: number; transforms: string[] } }).__seen,
    );
    expect(seen.transforms.length, "the picture was up").toBeGreaterThan(0);
    expect([...new Set(seen.transforms)], "nothing is scaled").toEqual(["none"]);
    expect(seen.to - seen.from, "over with the fade").toBeLessThan(700);
    await clickFocus(page, "basic:changeForm");
    await waitFor(async () => ((await facts(page)).version > before.version ? true : null), "a press is taken");
    expect(errors).toEqual([]);
  });
});
