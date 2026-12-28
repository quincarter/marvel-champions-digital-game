import { expect, test, type Page } from "@playwright/test";
import { clickText, isSceneUp, pressAt, pressEndTurn, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { villainDebugRect } from "../../overlay-helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { focusStop } from "../villain-helpers.js";
import { closeTableView, keepLayout, openPicked, rectOf } from "./helpers.js";

/**
 * Naming a defender on Face-off (#659): the characters who can take the hit are picked on the table itself, by a press
 * or with the pad, and the step panel's button then sends them. From `?screen=villain-interrupt`, a real Rhino game
 * paused on Spider-Man's Spider-Sense.
 */

const heroExhausted = (page: Page) =>
  gameFacts<boolean>(page, "(s) => s.game.instances[s.game.players[0].identity.instanceId].exhausted");

/** Whether the hand keeps a card lifted over its neighbors, as it does for the one the arrow keys are on. */
const cardLifted = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __mcBoardDebug: { handLifted(): readonly string[] } }).__mcBoardDebug.handLifted()
        .length > 0,
  );

/** Plays on until Rhino's attack asks who takes the hit, with the way of pressing that `press` is. */
async function reachDefend(page: Page, press: (control: string) => Promise<void>): Promise<void> {
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await keepLayout(page);
  await page.goto("/?screen=villain-interrupt");
  for (const control of ["startRect", "resolveRect"]) {
    await waitFor(() => villainDebugRect(page, control), control, 30_000);
    // A question that has only just come up ignores a stray press (#253): press until it is taken.
    await waitFor(
      async () => {
        await press(control);
        await page.waitForTimeout(400);
        return (await villainDebugRect(page, control)) ? null : true;
      },
      `${control} to answer`,
      15_000,
    );
  }
  await waitFor(
    () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcVillainPhaseDebug: { defendOptionIds(): string[] } }
          ).__mcVillainPhaseDebug.defendOptionIds().length > 1 || null,
      ),
    "the question who takes the hit",
    15_000,
  );
  await settle(page, { quietMs: 300, maxMs: 2000 });
  // This question ignores a stray press at first too.
  await page.waitForTimeout(600);
}

for (const [name, width, height] of [
  ["a wide screen", 1440, 900],
  ["a tablet", 1180, 820],
  ["an upright tablet", 820, 1180],
] as const)
  test(`on ${name} a press on your hero's side makes them the defender`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width, height });
    const press = async (control: string) => {
      const rect = await villainDebugRect(page, control);
      if (rect) await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
    };
    await reachDefend(page, press);
    expect(await heroExhausted(page)).toBe(false);

    const hero = await rectOf(page, "me");
    await pressAt(page, hero.x + hero.width * 0.4, hero.y + hero.height * 0.3);
    await waitFor(() => villainDebugRect(page, "confirmRect"), "the button that sends them");
    await settle(page, { quietMs: 300, maxMs: 2000 });
    await press("confirmRect");
    await waitFor(async () => ((await heroExhausted(page)) ? true : null), "the hero to exhaust to defend", 15_000);
    expect(errors).toEqual([]);
  });

test("a pad alone picks the defender on the table", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await installPad(page);
  await reachDefend(page, async (control) => {
    await padWake(page);
    await padTap(page, control === "resolveRect" ? PAD.x : PAD.a);
  });
  await padWake(page);
  // Taking the hit comes first, then the one character who can defend.
  const hero = await gameFacts<string>(page, "(s) => s.game.players[0].identity.instanceId");
  await focusStop(page, `option:${hero}`, (way) => padTap(page, PAD[way]));
  await padTap(page, PAD.a);
  await waitFor(() => villainDebugRect(page, "confirmRect"), "the button that sends them");
  await settle(page, { quietMs: 300, maxMs: 2000 });
  await padTap(page, PAD.start);
  await waitFor(async () => ((await heroExhausted(page)) ? true : null), "the hero to exhaust to defend", 15_000);
  expect(errors).toEqual([]);
});

test("the card you were on goes back into the hand once the villain phase has the keys", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 1180, height: 820 });
  await installWave6Helpers(page);
  await openPicked(page);
  await closeTableView(page);
  await waitFor(
    async () => {
      await page.keyboard.press("ArrowDown");
      await settle(page, { quietMs: 200, maxMs: 1500 });
      return (await cardLifted(page)) || null;
    },
    "a card of the hand to be lifted for the keys",
    15_000,
  );
  await pressEndTurn(page);
  // The end of the turn offers to discard first.
  await waitFor(async () => (await isSceneUp(page, "ChoiceOverlay")) || null, "the discard offer");
  await settle(page, { quietMs: 300, maxMs: 2000 });
  await clickText(page, "Decline", { sceneKey: "ChoiceOverlay" });
  await waitFor(() => villainDebugRect(page, "panelRect"), "the villain phase", 30_000);
  await settle(page, { quietMs: 300, maxMs: 2000 });
  // Up, it and its frame would cover the cards beside it, in a hand the panel has made narrower.
  expect(await cardLifted(page)).toBe(false);
  expect(errors).toEqual([]);
});
