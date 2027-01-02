import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickFocus, hasText, pressEndTurn, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { answerChoiceSheet } from "../../wave6-helpers-a.js";
import { teamUpGone } from "../layout-helpers.js";
import { cardRect, cast, centre } from "../shared.js";
import { click, clickCard, manualPhase, rect } from "../villain-helpers.js";
import { keepLayout } from "./helpers.js";
import type { Rect } from "../../../src/view/layout.js";

/** Nothing comes up over what has to be read or pressed (issue #659). */

const engagedMinions = (page: Page): Promise<string[]> =>
  gameFacts<string[]>(
    page,
    `(s) => s.game.players[0].playArea.filter((id) => s.game.cardPool[s.game.instances[id].cardId]?.type === "minion")`,
  );

const FULL = "screen=board&unlock=all&fixture=play-area-full&enemies=1";

const kind = (page: Page): Promise<string> =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { selectionKind(): string } }).__mcBoardDebug.selectionKind(),
  );

async function open(page: Page): Promise<void> {
  await openApp(page, FULL, { landing: "Board" });
  await teamUpGone(page);
  await settle(page);
}

test("ANSWER in the villain phase brings the question out only once the phase has stood aside", async ({ page }) => {
  const errors = trackPageErrors(page);
  await manualPhase(page, "face-off");
  await open(page);
  await pressEndTurn(page);
  // The turn's own questions come first, on the choice sheet with no villain phase behind it.
  await waitFor(async () => {
    if (await rect(page, "startRect")) return true;
    const up = await activeScenes(page);
    if (up.includes("ChoiceOverlay") && !up.includes("VillainPhaseOverlay")) await answerChoiceSheet(page);
    return null;
  }, "the villain phase");
  await page.evaluate(() => {
    const scope = window as unknown as { __mcGame: any; __sheetOver: number };
    scope.__sheetOver = 0;
    scope.__mcGame.events.on("postrender", () => {
      const { scene } = scope.__mcGame;
      const sheet = scene.getScene("ChoiceOverlay").sys;
      const above = scene.getIndex("ChoiceOverlay") > scene.getIndex("VillainPhaseOverlay");
      // The minions come out over the table to be picked (#1829), and the phase leaves the whole table to them.
      const aside = scene.getScene("VillainPhaseOverlay").asideForCards();
      if (sheet.isActive() && sheet.settings.visible && above && !aside) scope.__sheetOver += 1;
    });
  });
  await click(page, "startRect");
  await waitFor(async () => {
    const asked = await gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
    if (asked === "chooseMinionToActivate" && (await rect(page, "answerRect"))) return true;
    for (const name of ["answerRect", "nextRect", "flipRect", "resolveRect"])
      if (await rect(page, name)) return void (await click(page, name));
    return null;
  }, "the minion order question");
  await click(page, "answerRect");
  await waitFor(async () => (await hasText(page, "1 more to pick")) || null, "the minions out over the table");
  await settle(page);
  expect(await page.evaluate(() => (window as unknown as { __sheetOver: number }).__sheetOver)).toBe(0);
  expect(errors).toEqual([]);
});

test("the large card stays off every card being aimed at", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await keepLayout(page);
  await open(page);
  const { hero } = await cast(page);
  await clickFocus(page, "basic:changeForm");
  await settle(page);
  await clickFocus(page, "basic:attack");
  await waitFor(async () => ["choosingSource", "targeting"].includes(await kind(page)), "the attack");
  if ((await kind(page)) === "choosingSource") await clickCard(page, hero);
  await waitFor(async () => (await kind(page)) === "targeting", "the target pick");
  const villain = await gameFacts<string>(page, "(s) => s.game.activeVillainId");
  // Every target the box offers is rung on the table: the villain and the engaged minions.
  const targets = await Promise.all([villain, ...(await engagedMinions(page))].map((id) => cardRect(page, id)));
  await staysClear(page, targets);
});

test("nor does it cover the characters who could attack", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=attackers", { landing: "Board" });
  await settle(page);
  const { hero } = await cast(page);
  await clickFocus(page, "basic:attack");
  // First who attacks: the hero and his ready allies are what is chosen from.
  await waitFor(async () => (await kind(page)) === "choosingSource", "who attacks");
  const attackers = await gameFacts<string[]>(
    page,
    `(s) => s.game.players[0].playArea.filter((id) => {
      const card = s.game.instances[id];
      return s.game.cardPool[card.cardId]?.type === "ally" && !card.exhausted;
    })`,
  );
  await staysClear(page, await Promise.all([hero, ...attackers].map((id) => cardRect(page, id))));
});

/** Pointing at each of `targets` in turn, its large card opens and covers none of them. */
async function staysClear(page: Page, targets: readonly Rect[]): Promise<void> {
  const large = () =>
    page.evaluate(() =>
      (window as unknown as { __mcBoardDebug: { hoverRect(): Rect | null } }).__mcBoardDebug.hoverRect(),
    );
  for (const target of targets) {
    const at = centre(target);
    await page.mouse.move(at.x, at.y);
    const shown = await waitFor(large, "the large card");
    for (const other of targets) expect(overlap(shown, other)).toBe(false);
    await page.mouse.move(330, 20);
    await waitFor(async () => (await large()) === null, "the large card to close");
  }
  expect(targets.length).toBeGreaterThan(1);
}

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
