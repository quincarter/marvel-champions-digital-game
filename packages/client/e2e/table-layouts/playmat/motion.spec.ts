import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickFocus, findText, focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { cardRect, cast, centre, flight, landed, openGame, rectOf } from "./helpers.js";

/**
 * A card on the move across the two mats (#659): a press ends the flight there and then, and the table catches up on the
 * release, which goes to the control the press went down on.
 */

test.use({ reducedMotion: "no-preference" });

/** The villain's hit points as written on his card, which lag the game while the card flies. */
async function drawnHp(page: Page, villain: string): Promise<string> {
  const card = await cardRect(page, villain);
  const inside = (await findText(page, "1", "Board")).filter(
    (t) => t.x > card.x && t.x < card.x + card.width && t.y > card.y && t.y < card.y + card.height + 8,
  );
  return inside.find((t) => t.text === "14" || t.text === "12")?.text ?? "";
}

const version = (page: Page) => gameFacts<number>(page, "(s) => s.version");

/** Attacks the villain as the hero, and returns while the hero is still on the way to him. */
async function attackInFlight(page: Page): Promise<string> {
  await openGame(page);
  const { villain } = await cast(page);
  await clickFocus(page, "basic:changeForm");
  await waitFor(() => focusRect(page, "basic:attack"), "Attack is offered");
  await landed(page);
  await settle(page);
  const attack = centre((await focusRect(page, "basic:attack"))!);
  await page.mouse.click(attack.x, attack.y);
  await page.waitForFunction(
    () => {
      const now = (
        window as unknown as { __mcBoardDebug: { looseMotion(): { running: boolean; at: number | null } } }
      ).__mcBoardDebug.looseMotion();
      return now.running && now.at !== null;
    },
    undefined,
    { polling: "raf" },
  );
  return villain;
}

/** Puts a finger down at `at` while the card is still short of its hit. */
async function downInFlight(page: Page, at: { x: number; y: number }, villain: string): Promise<void> {
  await page.mouse.move(at.x, at.y);
  const now = await flight(page);
  expect(now.running && now.at! < 500, `the card is still on its way (${now.at} ms in)`).toBe(true);
  expect(await drawnHp(page, villain), "the hit is not shown yet").toBe("14");
  await page.mouse.down();
  await page.waitForTimeout(120);
}

test("a press on bare table ends the flight, shows the hit and does nothing more", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const villain = await attackInFlight(page);
  const area = await rectOf(page, "playArea");
  await downInFlight(page, centre(area), villain);
  expect((await flight(page)).running).toBe(false);
  const before = await version(page);
  // The table draws once the finger is up, so the control it went down on is still there to take the release.
  await page.mouse.up();
  await waitFor(async () => ((await drawnHp(page, villain)) === "12" ? true : null), "the hit is on the table");
  await page.waitForTimeout(700);
  expect(await version(page)).toBe(before);
  expect(await activeScenes(page)).toEqual(expect.not.arrayContaining(["InspectOverlay", "ChoiceOverlay"]));
  expect(await focusRect(page, "cancel")).toBeNull();
  expect(errors).toEqual([]);
});

test("a press on a card during the flight opens it once, after the release", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const villain = await attackInFlight(page);
  const scheme = (await cast(page)).scheme;
  await downInFlight(page, centre(await cardRect(page, scheme)), villain);
  expect((await flight(page)).running).toBe(false);
  expect(await activeScenes(page), "nothing opens under a finger still down").not.toContain("InspectOverlay");
  await page.mouse.up();
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the scheme opens");
  expect(errors).toEqual([]);
});

test("a key ends the flight", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const villain = await attackInFlight(page);
  const before = await version(page);
  expect((await flight(page)).at).toBeLessThan(500);
  await page.keyboard.press("Shift");
  await page.waitForTimeout(120);
  expect((await flight(page)).running).toBe(false);
  await waitFor(async () => ((await drawnHp(page, villain)) === "12" ? true : null), "the hit is on the table");
  expect(await version(page)).toBe(before);
  expect(errors).toEqual([]);
});
