import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  pressAt,
  pressEndTurn,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
  waitForText,
  zoneRect,
} from "../../helpers.js";
import { answerChoiceSheet, installWave6Helpers } from "../../wave6-helpers-a.js";
import { gameFacts, playHandCardByClicks, type Rect } from "../../wave6-helpers-b.js";
import { cardRect, cast, centre, expectOnScreen, hoverShown, openGame, rectOf } from "./helpers.js";

/** A real game on the two mats (#659): a card looked at, one played, the turn ended, and the table at other sizes. */

const INTERROGATION_ROOM = "01063";

async function readFrom(page: Page, id: string, name: string): Promise<void> {
  const at = centre(await cardRect(page, id));
  await page.mouse.move(8, 8, { steps: 4 });
  await page.mouse.move(at.x, at.y, { steps: 6 });
  await waitFor(async () => ((await hoverShown(page)) === id ? true : null), `the popover on ${name}`);
  await page.mouse.click(at.x, at.y, { button: "right" });
  await waitForText(page, name, { sceneKey: "InspectOverlay" });
  await pressKey(page, "Escape");
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true), "Inspect closed");
}

test("reads cards off the table, plays one and ends the turn", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await openGame(page);
  const { villain, hero } = await cast(page);
  await readFrom(page, villain, "Rhino");
  await readFrom(page, hero, "Peter Parker");

  await playHandCardByClicks(page, INTERROGATION_ROOM);
  const played = await waitFor(
    () => gameFacts<string | null>(page, "(s) => s.game.players[0].playArea[0] ?? null"),
    "the card in play",
  );
  await settle(page);
  const [card, area] = [await cardRect(page, played), await rectOf(page, "playArea")];
  expect(centre(card).x).toBeGreaterThan(area.x);
  expect(centre(card).x).toBeLessThan(area.x + area.width);
  expect(centre(card).y).toBeGreaterThan(area.y);
  expect(centre(card).y).toBeLessThan(area.y + area.height);
  await readFrom(page, played, "Interrogation Room");

  await pressEndTurn(page);
  await waitFor(
    async () => {
      if ((await activeScenes(page)).includes("ChoiceOverlay")) await answerChoiceSheet(page);
      const step = await gameFacts<{ round: number; phase: string }>(
        page,
        "(s) => ({ round: s.game.round, phase: s.game.step.phase })",
      );
      return step.round === 2 && step.phase === "player" ? true : null;
    },
    "the next turn",
    90_000,
  );
  expect(errors).toEqual([]);
});

const ZONES = ["chrome", "threat", "villain", "enemies", "encounter", "me", "playArea", "myPiles", "hand", "actionBar"];
const MAT_ZONES = ["threat", "villain", "enemies", "encounter", "me", "playArea", "myPiles"];

const overlap = (a: Rect, b: Rect) =>
  a.x + 1 < b.x + b.width && b.x + 1 < a.x + a.width && a.y + 1 < b.y + b.height && b.y + 1 < a.y + a.height;

test("keeps every zone and card on screen as the window changes shape", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const { villain, hero, scheme } = await cast(page);
  const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
  for (const size of [
    { width: 1180, height: 820 },
    { width: 820, height: 1180 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await waitFor(async () => {
      const bar = await zoneRect(page, "chrome");
      return bar && Math.abs(bar.width - size.width) < 2 ? true : null;
    }, `the table laid out ${size.width} wide`);
    await settle(page);
    const at = `${size.width}x${size.height}`;
    const zones = new Map<string, Rect>();
    for (const name of ZONES) {
      const rect = await rectOf(page, name);
      expectOnScreen(page, rect, `${name} at ${at}`);
      zones.set(name, rect);
    }
    // Upright, the play area is your whole mat: your hero and your piles stand inside it (`tiles/hero.ts`).
    const inMat = (one: string, other: string) =>
      size.height > size.width
        ? [one, other].find(
            (name) => name !== "playArea" && ["me", "myPiles"].includes(name) && [one, other].includes("playArea"),
          )
        : undefined;
    for (const [i, one] of MAT_ZONES.entries())
      for (const other of MAT_ZONES.slice(i + 1)) {
        const inside = inMat(one, other);
        if (inside) {
          const [own, mat] = [zones.get(inside)!, zones.get("playArea")!];
          expect(own.x >= mat.x - 1 && own.y >= mat.y - 1 && own.x + own.width <= mat.x + mat.width + 1).toBe(true);
          continue;
        }
        expect(overlap(zones.get(one)!, zones.get(other)!), `${one} over ${other} at ${at}`).toBe(false);
      }
    for (const [name, id] of [
      ["the villain", villain],
      ["the hero", hero],
      ["the main scheme", scheme],
    ] as const)
      expectOnScreen(page, await cardRect(page, id), `${name} at ${at}`);
    // The hand is fanned and runs off the foot on a wide screen, so each card's middle is what has to show.
    for (const id of hand) {
      const middle = centre(await cardRect(page, id));
      expectOnScreen(page, { ...middle, width: 1, height: 1 }, `hand card ${id} at ${at}`);
    }
  }
  // Still a table that takes a press where it now stands.
  const spot = centre(await cardRect(page, villain));
  await pressAt(page, spot.x, spot.y);
  await waitForText(page, "Rhino", { sceneKey: "InspectOverlay" });
  expect(errors).toEqual([]);
});
